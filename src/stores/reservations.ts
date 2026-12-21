import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { ReservationStatus } from '../api/types'

export interface BookingDraft {
  venueName: string
  phoneNumber: string
  partySize: string
  reservationName: string
  date: string
  time: string
  requests: string
}

export interface BookingRecord {
  reservationId: string
  status: ReservationStatus
  callId: string | null
  venueName: string
  date: string
  time: string
  partySize: number
  requestedAt: string
}

const KEY = 'cliptrip.reservations'

/**
 * 백엔드에 예약 목록 조회 API가 아직 없어서, 이 브라우저에서 요청한 예약을
 * localStorage 에 보관해 「예약내역」에 보여준다.
 */
export const useReservationStore = defineStore('reservations', () => {
  const records = ref<BookingRecord[]>(read())

  watch(records, (v) => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

  function read(): BookingRecord[] {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]')
    } catch {
      return []
    }
  }

  function add(record: BookingRecord) {
    records.value = [record, ...records.value.filter((r) => r.reservationId !== record.reservationId)]
  }

  return { records, add }
})

export const emptyDraft = (): BookingDraft => ({
  venueName: '',
  phoneNumber: '',
  partySize: '',
  reservationName: '',
  date: '',
  time: '',
  requests: '',
})

export const reservationStatusLabel: Record<ReservationStatus, string> = {
  REQUESTED: '예약 요청됨 · 통화 대기',
  CONFIRMED: '예약 확정',
  NOT_CONFIRMED: '예약 불가',
  FAILED: '통화 실패',
  CANCELLATION_REQUESTED: '취소 요청됨',
  CANCELLED: '예약 취소됨',
}
