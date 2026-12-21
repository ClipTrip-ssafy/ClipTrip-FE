import { watch } from 'vue'
import { useAuthStore } from '../stores/auth'

/** 로그인 상태가 확정되면 load 를 부른다(로그인 시마다 다시). */
export function useWhenLoggedIn(load: () => unknown) {
  const auth = useAuthStore()
  watch(
    () => auth.loggedIn,
    (loggedIn) => {
      if (loggedIn) load()
    },
    { immediate: true },
  )
  return auth
}
