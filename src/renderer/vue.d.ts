import 'vue-router'
import type { AxiosInstance } from 'axios'
import type notification from './services/notification'

declare module 'vue/types/vue' {
  interface Vue {
    $notify: typeof notification.notify
    $http: AxiosInstance
  }
}
