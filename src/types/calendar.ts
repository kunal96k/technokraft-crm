export type HolidayType =
  | 'NATIONAL'
  | 'FESTIVAL'
  | 'COMPANY'
  | 'REGIONAL'
  | 'OPTIONAL'
  | 'HALF_DAY_HOLIDAY';

export type SaturdayOffPattern = 'NONE' | 'SECOND_AND_FOURTH' | 'FIRST_AND_THIRD' | 'ALL';

export interface CompanyHolidayRecord {
  id: number;
  holidayDate: string;
  name: string;
  holidayType: HolidayType;
  description?: string | null;
  isRecurring: boolean;
  department?: string | null;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface HolidayRequestPayload {
  holidayDate: string;
  name: string;
  holidayType: HolidayType;
  description?: string;
  isRecurring: boolean;
  department?: string;
}

export interface CalendarSettingsRecord {
  weeklyOffDays: string[];
  saturdayOffPattern: SaturdayOffPattern;
  updatedByName?: string | null;
  updatedAt?: string | null;
}

export interface ResolvedCalendarDay {
  date: string;
  dayOfWeek: string;
  isHoliday?: boolean;
  isWeeklyOff?: boolean;
  isCustomHoliday?: boolean;
  holiday?: boolean;
  weeklyOff?: boolean;
  customHoliday?: boolean;
  label?: string | null;
  holidayType?: string | null;
  customHolidayId?: number | null;
  department?: string | null;
  isRecurring?: boolean;
}

export interface MonthCalendarResponse {
  year: number;
  month: number;
  totalDays: number;
  workingDays: number;
  weeklyOffCount: number;
  customHolidayCount: number;
  totalHolidayDays: number;
  settings: CalendarSettingsRecord;
  days: ResolvedCalendarDay[];
  upcomingHolidays: CompanyHolidayRecord[];
}
