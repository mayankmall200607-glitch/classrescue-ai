/**
 * Exact initial dataset for ClassRescue Demo Mode (mirrors server/src/seedData.js).
 */

export const INITIAL_FACULTY = [
  {
    name: 'Patil',
    department: 'Computer Engineering',
    title: 'Prof. Patil',
    honorific: 'Patil sir',
    subjects: ['DSA'],
    email: 'patil@classrescue.edu',
    freePeriods: [],
  },
  {
    name: 'Kulkarni',
    department: 'Computer Engineering',
    title: 'Prof. Kulkarni',
    honorific: 'Kulkarni sir',
    subjects: ['DBMS Lab', 'DBMS'],
    email: 'kulkarni@classrescue.edu',
    freePeriods: [{ start: 12, end: 13 }],
  },
  {
    name: 'Joshi',
    department: 'Applied Sciences',
    title: 'Prof. Joshi',
    honorific: 'Joshi sir',
    subjects: ['Maths', 'DSA'],
    email: 'joshi@classrescue.edu',
    freePeriods: [{ start: 10, end: 12 }],
  },
  {
    name: 'Deshmukh',
    department: 'Computer Engineering',
    title: 'Prof. Deshmukh',
    honorific: 'Deshmukh sir',
    subjects: ['DSA', 'Algorithms'],
    email: 'deshmukh@classrescue.edu',
    freePeriods: [{ start: 11, end: 13 }],
  },
];

export const INITIAL_ROOMS = [
  {
    name: '301',
    displayName: 'Room 301',
    display_name: 'Room 301',
    type: 'classroom',
    capacity: 60,
    building: 'Academic Block A',
    freePeriods: [],
  },
  {
    name: '302',
    displayName: 'Room 302',
    display_name: 'Room 302',
    type: 'classroom',
    capacity: 60,
    building: 'Academic Block A',
    freePeriods: [],
  },
  {
    name: '303',
    displayName: 'Room 303',
    display_name: 'Room 303',
    type: 'classroom',
    capacity: 60,
    building: 'Academic Block A',
    freePeriods: [{ start: 10, end: 13 }],
  },
  {
    name: 'Lab 1',
    displayName: 'Lab 1',
    display_name: 'Lab 1',
    type: 'lab',
    capacity: 30,
    building: 'Computing Wing',
    freePeriods: [{ start: 12, end: 13 }],
  },
  {
    name: 'Lab 2',
    displayName: 'Lab 2',
    display_name: 'Lab 2',
    type: 'lab',
    capacity: 30,
    building: 'Computing Wing',
    freePeriods: [],
  },
];

export const INITIAL_TIMETABLE = [
  {
    id: 'tt-sya-dsa-10',
    start_hour: 10,
    end_hour: 11,
    class_name: 'SY-A',
    subject: 'DSA',
    session_type: 'lecture',
    faculty_name: 'Patil',
    room_name: '301',
  },
  {
    id: 'tt-sya-dbmslab-11',
    start_hour: 11,
    end_hour: 12,
    class_name: 'SY-A',
    subject: 'DBMS Lab',
    session_type: 'lab',
    faculty_name: 'Kulkarni',
    room_name: 'Lab 2',
  },
  {
    id: 'tt-syb-dsa-11',
    start_hour: 11,
    end_hour: 12,
    class_name: 'SY-B',
    subject: 'DSA',
    session_type: 'lecture',
    faculty_name: 'Patil',
    room_name: '302',
  },
  {
    id: 'tt-syb-maths-12',
    start_hour: 12,
    end_hour: 13,
    class_name: 'SY-B',
    subject: 'Maths',
    session_type: 'lecture',
    faculty_name: 'Joshi',
    room_name: '302',
  },
];

export const INITIAL_SETTINGS = {
  coordinator_name: 'Dr. Meera Nair',
  department: 'Computer Engineering',
  college_name: 'AIgnite Institute of Technology',
  academic_term: 'Even Semester 2026',
  prefer_lowest_load: 'true',
  auto_generate_notices: 'true',
};

