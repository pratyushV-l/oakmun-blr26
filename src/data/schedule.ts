type ScheduleEvent = [
  title: string, start: string, end: string | null,
  batch?: 'A' | 'B', venue?: string,
];

export const scheduleDays: { date: string; shortDate: string; items: ScheduleEvent[] }[] = [
  {
    date: 'Thursday, 17 Dec', shortDate: '17 December',
    items: [
      ['Arrival and Registration', '7:30 AM', '8:15 AM'],
      ['Settling Down in the MPH', '8:15 AM', '8:30 AM'],
      ['Opening Ceremony', '8:30 AM', '10:00 AM'],
      ['Break', '10:00 AM', '10:15 AM'],
      ['Committee Session 1', '10:15 AM', '11:40 AM', 'A'],
      ['Committee Session 1', '10:15 AM', '12:40 PM', 'B'],
      ['Lunch', '11:40 AM', '12:10 PM', 'A'],
      ['Committee Session 2', '12:10 PM', '2:00 PM', 'A'],
      ['Lunch', '12:40 PM', '1:10 PM', 'B'],
      ['Committee Session 2', '1:10 PM', '2:00 PM', 'B'],
      ['Dispersal', '2:00 PM', null],
    ],
  },
  {
    date: 'Friday, 18 Dec', shortDate: '18 December',
    items: [
      ['Arrival and Bag Checks', '7:30 AM', '8:15 AM'],
      ['Committee Session 3', '8:15 AM', '10:00 AM'],
      ['Break', '10:00 AM', '10:15 AM'],
      ['Committee Session 4', '10:15 AM', '12:50 PM'],
      ['Lunch', '12:50 PM', '1:20 PM', 'A'],
      ['Lunch', '1:30 PM', '2:00 PM', 'B'],
      ['Committee Session 5', '2:00 PM', '4:15 PM'],
      ['Socials', '4:15 PM', '7:15 PM'],
    ],
  },
  {
    date: 'Saturday, 19 Dec', shortDate: '19 December',
    items: [
      ['Arrival and Bag Checks', '7:30 AM', '8:15 AM'],
      ['Committee Session 6', '8:15 AM', '10:15 AM'],
      ['Break', '10:15 AM', '10:30 AM'],
      ['Committee Session 7', '10:30 AM', '11:30 AM'],
      ['Lunch', '11:30 AM', '12:00 PM', 'A', 'EYP Area'],
      ['Lunch', '12:00 PM', '12:30 PM', 'B', 'EYP Area'],
      ['Closing Ceremony', '12:30 PM', '2:00 PM'],
      ['Dispersal', '2:00 PM', null],
    ],
  },
];

export const lunchBatches = [
  { batch: 'A', total: 117, committees: 'DISEC (27), H-UNSC (20), INTERPOL (20), Alea Iacta Est (22), IPC (13), Committee X (15)' },
  { batch: 'B', total: 121, committees: 'GA/UNGA (39), UNHRC (47), FATF (17), Lok Sabha (18)' },
];
