import type { ReservationBody, ReservationStatus } from '../api/types'

export const languages = { ko: '한국어', en: '영어', ja: '일본어', zh: '중국어' }

export interface BookingDraft {
  venueName: string
  phoneNumber: string
  partySize: string
  reservationName: string
  date: string
  time: string
  tripId: string
  callLanguage: ReservationBody['callLanguage']
  contact: string
  shareContact: boolean
  requests: string
}

export const emptyDraft = (): BookingDraft => ({
  venueName: '',
  phoneNumber: '',
  partySize: '',
  reservationName: '',
  date: '',
  time: '',
  tripId: '',
  callLanguage: 'ko',
  contact: '',
  shareContact: false,
  requests: '',
})

export const reservationStatusLabel: Record<ReservationStatus, string> = {
  DISPATCH_UNKNOWN: '발신 여부 확인 중',
  UNDETERMINED: '예약 결과 확인 필요',
  RESCHEDULE_REQUESTED: '변경 요청됨',
  RESCHEDULE_UNDETERMINED: '변경 결과 확인 필요',
  CANCELLATION_UNDETERMINED: '취소 결과 확인 필요',
  REQUESTED: '예약 요청됨 · 통화 대기',
  CONFIRMED: '예약 확정',
  NOT_CONFIRMED: '예약 불가',
  FAILED: '통화 실패',
  CANCELLATION_REQUESTED: '취소 요청됨',
  CANCELLED: '예약 취소됨',
}
