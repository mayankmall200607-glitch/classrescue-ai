/**
 * Natural Language Disruption Parser for ClassRescue.
 *
 * 1. If GEMINI_API_KEY is configured, calls Gemini API to extract structured JSON.
 * 2. Validates every extracted entity against known DB faculty and rooms (never invents resources).
 * 3. Falls back seamlessly to a deterministic rule-based NLP parser when no API key is present
 *    or if the Gemini call fails.
 * 4. Returns clarification questions when critical information is missing or ambiguous.
 */

import { DAY_START, DAY_END, normalizeCollegeHour } from './timeUtils.js';

/**
 * Parse a natural language disruption description.
 * @param {string} text
 * @param {{ faculty: Array, rooms: Array }} context
 */
export async function parseDisruption(text, context) {
  const input = (text || '').trim();
  if (!input) {
    return {
      needsClarification: true,
      clarificationQuestion:
        'Please describe the disruption, including which faculty member, classroom, or lab is unavailable and for which time period (e.g., "Patil sir is on leave after 11." or "Lab 2 PCs are down today.").',
      parserSource: 'rule-based',
      rawInput: input,
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const aiResult = await parseWithGemini(input, context, apiKey);
      if (aiResult) {
        return validateParsedOutput(aiResult, context, input, 'gemini');
      }
    } catch (err) {
      console.warn('[ClassRescue Parser] Gemini API failed, using rule-based fallback:', err.message);
    }
  }

  const ruleResult = parseWithRules(input, context);
  return validateParsedOutput(ruleResult, context, input, 'rule-based');
}

async function parseWithGemini(input, context, apiKey) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const facultyNames = context.faculty.map((f) => f.name);
  const roomNames = context.rooms.map((r) => `${r.displayName} (${r.type}, key="${r.name}")`);

  const prompt = `You are a timetable disruption parser for a college scheduling system.
Parse the user message into a single JSON object. Do NOT invent any faculty or room names.

Known faculty names: ${JSON.stringify(facultyNames)}
Known rooms/labs: ${JSON.stringify(roomNames)}
College day window: 10 AM (10) to 1 PM (13). Use 24-hour integers (10, 11, 12, 13).

Rules:
- "after 11", "post 11", "from 11", "from 11 AM" => startHour: 11, endHour: 13
- "today", "all day", "whole day", "entire day" => startHour: 10, endHour: 13
- "10-11" or "10 to 11" => startHour: 10, endHour: 11
- "before 12" or "till 12" or "until 12" => startHour: 10, endHour: 12
- If the time is completely unspecified for a faculty absence (e.g., "Patil sir is on leave" with no time/today), set startHour: null, endHour: null and needsClarification: true.
- If the resource name is missing or ambiguous, set resourceName: null and needsClarification: true.

User message: "${input.replace(/"/g, '\\"')}"

Return ONLY valid JSON with these exact keys:
{
  "resourceType": "faculty" | "classroom" | "lab" | null,
  "resourceName": string | null,
  "startHour": number | null,
  "endHour": number | null,
  "disruptionType": "faculty_leave" | "room_unavailable" | "equipment_failure" | "unknown",
  "summary": string,
  "needsClarification": boolean,
  "clarificationQuestion": string | null
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty Gemini response');
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Non-JSON Gemini response');
    return JSON.parse(jsonMatch[0]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reliable rule-based natural language parser covering common college coordinator phrasings.
 */
export function parseWithRules(input, context) {
  const lower = input.toLowerCase();

  // 1. Identify resource (Lab, Room, or Faculty)
  let resourceType = null;
  let resourceName = null;
  let matchedAllDayHint = false;

  // Match Labs first (e.g., "Lab 2", "lab2", "laboratory 2")
  const labMatch = lower.match(/\b(?:lab(?:oratory)?)\s*[-#]?\s*(\d+)\b/);
  if (labMatch) {
    const candidate = `Lab ${labMatch[1]}`;
    const found = context.rooms.find(
      (r) => r.type === 'lab' && r.name.toLowerCase() === candidate.toLowerCase()
    );
    if (found) {
      resourceType = 'lab';
      resourceName = found.name;
    } else {
      return {
        resourceType: 'lab',
        resourceName: candidate,
        unknownResource: true,
        startHour: null,
        endHour: null,
        disruptionType: 'equipment_failure',
        needsClarification: true,
        clarificationQuestion: `I couldn't find "${candidate}" in the system. Known labs are: ${context.rooms
          .filter((r) => r.type === 'lab')
          .map((r) => r.displayName)
          .join(', ')}. Which lab is affected?`,
      };
    }
  }

  // Match Rooms (e.g., "Room 301", "room302", "classroom 303", or standalone "301")
  if (!resourceName) {
    const roomMatch =
      lower.match(/\b(?:room|classroom|class\s*room|hall)\s*[-#]?\s*(\d{3})\b/) ||
      lower.match(/\b(30[1-9])\b/);
    if (roomMatch) {
      const candidate = roomMatch[1];
      const found = context.rooms.find(
        (r) => r.type === 'classroom' && r.name.toLowerCase() === candidate.toLowerCase()
      );
      if (found) {
        resourceType = 'classroom';
        resourceName = found.name;
      } else {
        return {
          resourceType: 'classroom',
          resourceName: `Room ${candidate}`,
          unknownResource: true,
          startHour: null,
          endHour: null,
          disruptionType: 'room_unavailable',
          needsClarification: true,
          clarificationQuestion: `I couldn't find Room ${candidate} in the system. Known classrooms are: ${context.rooms
            .filter((r) => r.type === 'classroom')
            .map((r) => r.displayName)
            .join(', ')}. Which classroom is affected?`,
        };
      }
    }
  }

  // Match Faculty names from DB (handles "Patil sir", "Prof. Patil", "Patil faculty", etc.)
  if (!resourceName) {
    for (const f of context.faculty) {
      const re = new RegExp(`\\b${escapeRegex(f.name.toLowerCase())}\\b`, 'i');
      if (re.test(lower)) {
        resourceType = 'faculty';
        resourceName = f.name;
        break;
      }
    }
  }

  // Detect generic unknown teacher/lab/room phrasing when nothing matched
  if (!resourceName) {
    const mentionsLab = /\b(lab|laboratory|pc|pcs|computer|computers|system|systems|projector|equipment)\b/.test(
      lower
    );
    const mentionsRoom = /\b(room|classroom|hall)\b/.test(lower);
    const mentionsFaculty = /\b(sir|ma'am|madam|prof|professor|faculty|teacher|lecturer|leave|absent)\b/.test(
      lower
    );

    if (mentionsLab) {
      return {
        resourceType: 'lab',
        resourceName: null,
        startHour: null,
        endHour: null,
        disruptionType: 'equipment_failure',
        needsClarification: true,
        clarificationQuestion: `Which laboratory is affected? Please specify one of: ${context.rooms
          .filter((r) => r.type === 'lab')
          .map((r) => r.displayName)
          .join(', ')}.`,
      };
    }
    if (mentionsRoom) {
      return {
        resourceType: 'classroom',
        resourceName: null,
        startHour: null,
        endHour: null,
        disruptionType: 'room_unavailable',
        needsClarification: true,
        clarificationQuestion: `Which classroom is unavailable? Please specify one of: ${context.rooms
          .filter((r) => r.type === 'classroom')
          .map((r) => r.displayName)
          .join(', ')}.`,
      };
    }
    if (mentionsFaculty) {
      return {
        resourceType: 'faculty',
        resourceName: null,
        startHour: null,
        endHour: null,
        disruptionType: 'faculty_leave',
        needsClarification: true,
        clarificationQuestion: `Which faculty member is unavailable and from what time? Known faculty: ${context.faculty
          .map((f) => f.name)
          .join(', ')}.`,
      };
    }
    return {
      resourceType: null,
      resourceName: null,
      startHour: null,
      endHour: null,
      disruptionType: 'unknown',
      needsClarification: true,
      clarificationQuestion:
        'I could not identify the affected faculty member, classroom, or lab. Try describing it like "Patil sir is on leave after 11." or "Lab 2 PCs are down today."',
    };
  }

  // 2. Detect disruption type
  let disruptionType = 'unknown';
  if (resourceType === 'faculty') {
    disruptionType = 'faculty_leave';
  } else if (
    resourceType === 'lab' ||
    /\b(pc|pcs|computer|computers|hardware|equipment|power|ac|projector|internet|network|down|broken|not working|out of order|maintenance|fault|fail)/i.test(
      lower
    )
  ) {
    disruptionType = 'equipment_failure';
  } else {
    disruptionType = 'room_unavailable';
  }

  // 3. Parse time window
  let startHour = null;
  let endHour = null;

  // Explicit range: "11-12", "11 to 12", "from 11 AM to 1 PM", "11:00 - 12:00", "between 11 and 12"
  const rangeMatch =
    lower.match(
      /(?:from|between)?\s*(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:-|–|to|and|till|until)\s*(\d{1,2})(?::00)?\s*(am|pm)?\b/
    );
  if (rangeMatch && !/\b(?:room|lab|block|pc)\s*$/.test(lower.slice(0, rangeMatch.index))) {
    const s = normalizeCollegeHour(rangeMatch[1], rangeMatch[2]);
    const e = normalizeCollegeHour(rangeMatch[3], rangeMatch[4]);
    if (s !== null && e !== null && e > s && s >= 8 && e <= 18) {
      startHour = Math.max(DAY_START, s);
      endHour = Math.min(DAY_END, e);
    }
  }

  // "after 11", "post 11", "from 11", "from 11 AM", "starting 11", "11 onwards"
  if (startHour === null) {
    const afterMatch =
      lower.match(/\b(?:after|post|from|starting(?:\s+at)?|since)\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/) ||
      lower.match(/\b(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:onwards|onward)\b/);
    if (afterMatch) {
      const s = normalizeCollegeHour(afterMatch[1], afterMatch[2]);
      if (s !== null && s >= 8 && s <= 17) {
        startHour = Math.max(DAY_START, s);
        endHour = DAY_END;
      }
    }
  }

  // "before 12", "till 12", "until 12", "upto 12"
  if (startHour === null) {
    const beforeMatch = lower.match(/\b(?:before|till|until|up\s*to)\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/);
    if (beforeMatch) {
      const e = normalizeCollegeHour(beforeMatch[1], beforeMatch[2]);
      if (e !== null && e >= 9 && e <= 18) {
        startHour = DAY_START;
        endHour = Math.min(DAY_END, e);
      }
    }
  }

  // "at 11" / "at 11 AM" (single 1-hour slot)
  if (startHour === null) {
    const atMatch = lower.match(/\bat\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/);
    if (atMatch) {
      const s = normalizeCollegeHour(atMatch[1], atMatch[2]);
      if (s !== null && s >= DAY_START && s < DAY_END) {
        startHour = s;
        endHour = s + 1;
      }
    }
  }

  // "today", "all day", "whole day", "entire day", "full day", "not working", "are down"
  if (startHour === null) {
    if (
      /\b(today|all\s*day|whole\s*day|entire\s*day|full\s*day|morning|afternoon)\b/.test(lower)
    ) {
      startHour = DAY_START;
      endHour = DAY_END;
      matchedAllDayHint = true;
    } else if (
      (resourceType === 'lab' || resourceType === 'classroom') &&
      /\b(down|not\s*working|broken|out\s*of\s*order|unavailable|maintenance|closed|shut|power\s*cut|damaged|failed|offline)\b/.test(
        lower
      )
    ) {
      // Equipment/room outages without a time default to clarification or full day?
      // Ask politely only if completely vague; "not working" / "down" for a room implies full day.
      startHour = DAY_START;
      endHour = DAY_END;
      matchedAllDayHint = true;
    }
  }

  // Check if time is still missing (e.g., "Patil sir is on leave" with no time/today)
  if (startHour === null || endHour === null) {
    return {
      resourceType,
      resourceName,
      startHour: null,
      endHour: null,
      disruptionType,
      needsClarification: true,
      clarificationQuestion: `When is ${
        resourceType === 'faculty' ? `Prof. ${resourceName}` : resourceName
      } unavailable? Please specify a time window (e.g., "after 11", "11–12", or "all day today").`,
      summary: `${resourceName} disruption detected, awaiting time window.`,
    };
  }

  // Validate time range falls within schedule day
  if (startHour >= DAY_END || endHour <= DAY_START || endHour <= startHour) {
    return {
      resourceType,
      resourceName,
      startHour,
      endHour,
      disruptionType,
      needsClarification: true,
      clarificationQuestion: `The specified time falls outside today's timetable window (10 AM to 1 PM). Could you specify a time between 10 AM and 1 PM?`,
    };
  }

  return {
    resourceType,
    resourceName,
    startHour,
    endHour,
    disruptionType,
    needsClarification: false,
    clarificationQuestion: null,
    assumedFullDay: matchedAllDayHint,
    summary: buildParsedSummary(resourceType, resourceName, startHour, endHour, disruptionType),
  };
}

function buildParsedSummary(resourceType, resourceName, startHour, endHour, disruptionType) {
  const startLabel = startHour > 12 ? `${startHour - 12} PM` : startHour === 12 ? '12 PM' : `${startHour} AM`;
  const endLabel = endHour > 12 ? `${endHour - 12} PM` : endHour === 12 ? '12 PM' : `${endHour} AM`;
  const windowLabel =
    startHour === DAY_START && endHour === DAY_END
      ? 'all day (10 AM to 1 PM)'
      : endHour === DAY_END
      ? `after ${startLabel} (${startLabel} to ${endLabel})`
      : `from ${startLabel} to ${endLabel}`;

  if (resourceType === 'faculty') {
    return `Prof. ${resourceName} is unavailable ${windowLabel}.`;
  }
  if (disruptionType === 'equipment_failure') {
    return `${resourceName} has an equipment failure and is unavailable ${windowLabel}.`;
  }
  return `${resourceName} is unavailable ${windowLabel}.`;
}

function validateParsedOutput(parsed, context, rawInput, source) {
  if (!parsed || parsed.needsClarification) {
    return {
      needsClarification: true,
      clarificationQuestion:
        parsed?.clarificationQuestion ||
        'Could you clarify which faculty member, classroom, or lab is unavailable and for which time period?',
      resourceType: parsed?.resourceType || null,
      resourceName: parsed?.resourceName || null,
      startHour: parsed?.startHour ?? null,
      endHour: parsed?.endHour ?? null,
      disruptionType: parsed?.disruptionType || 'unknown',
      parserSource: source,
      rawInput,
    };
  }

  // Strictly match resource against DB so neither Gemini nor rules can invent entities
  let canonicalType = parsed.resourceType;
  let canonicalName = parsed.resourceName;

  if (canonicalType === 'faculty') {
    const f = context.faculty.find(
      (x) => x.name.toLowerCase() === String(canonicalName || '').replace(/^(prof\.?\s*|dr\.?\s*)/i, '').replace(/\s*(sir|ma'am|madam|faculty)$/i, '').trim().toLowerCase()
    );
    if (!f) {
      return {
        needsClarification: true,
        clarificationQuestion: `Faculty member "${canonicalName}" is not registered in ClassRescue. Known faculty: ${context.faculty
          .map((x) => x.name)
          .join(', ')}.`,
        parserSource: source,
        rawInput,
      };
    }
    canonicalName = f.name;
  } else if (canonicalType === 'room' || canonicalType === 'classroom' || canonicalType === 'lab') {
    const rawRoom = String(canonicalName || '').trim().toLowerCase().replace(/^room\s+/, '');
    const r = context.rooms.find(
      (x) =>
        x.name.toLowerCase() === rawRoom ||
        x.display_name.toLowerCase() === String(canonicalName || '').trim().toLowerCase()
    );
    if (!r) {
      return {
        needsClarification: true,
        clarificationQuestion: `Room/Lab "${canonicalName}" is not registered in ClassRescue. Known resources: ${context.rooms
          .map((x) => x.display_name)
          .join(', ')}.`,
        parserSource: source,
        rawInput,
      };
    }
    canonicalType = r.type; // 'classroom' or 'lab'
    canonicalName = r.name;
  }

  const startHour = Number(parsed.startHour);
  const endHour = Number(parsed.endHour);

  if (
    !Number.isFinite(startHour) ||
    !Number.isFinite(endHour) ||
    startHour < DAY_START ||
    endHour > DAY_END ||
    endHour <= startHour
  ) {
    return {
      needsClarification: true,
      clarificationQuestion: `Please specify a valid time period between 10 AM and 1 PM for ${canonicalName}.`,
      resourceType: canonicalType,
      resourceName: canonicalName,
      parserSource: source,
      rawInput,
    };
  }

  return {
    needsClarification: false,
    clarificationQuestion: null,
    resourceType: canonicalType,
    resourceName: canonicalName,
    startHour,
    endHour,
    disruptionType: parsed.disruptionType || (canonicalType === 'faculty' ? 'faculty_leave' : 'room_unavailable'),
    summary: buildParsedSummary(canonicalType, canonicalName, startHour, endHour, parsed.disruptionType),
    parserSource: source,
    rawInput,
  };
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

