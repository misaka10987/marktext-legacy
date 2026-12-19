declare module 'dom-autoscroller' {
  export default function autoScroll(elements: HTMLElement[], options: {
    margin: number
    maxSpeed: number
    scrollWhenOutside: boolean
    autoScroll: () => boolean
  }): { down: boolean, destroy: (force?: boolean) => void }
}

declare const __nodeModules: string
interface Window { __static: string }

declare module 'vue-electron' {
  import type { PluginObject } from 'vue'
  const plugin: PluginObject<never>
  export default plugin
}

declare module 'element-ui/lib/locale/lang/en' {
  const language: Record<string, unknown>
  export default language
}

declare module 'element-ui/lib/locale' {
  const locale: { use(language: Record<string, unknown>): void }
  export default locale
}

declare module 'element-ui/lib/dialog' { export { Dialog as default } from 'element-ui' }
declare module 'element-ui/lib/form' { export { Form as default } from 'element-ui' }
declare module 'element-ui/lib/form-item' { export { FormItem as default } from 'element-ui' }
declare module 'element-ui/lib/input-number' { export { InputNumber as default } from 'element-ui' }
declare module 'element-ui/lib/button' { export { Button as default } from 'element-ui' }
declare module 'element-ui/lib/tooltip' { export { Tooltip as default } from 'element-ui' }
declare module 'element-ui/lib/upload' { export { Upload as default } from 'element-ui' }
declare module 'element-ui/lib/slider' { export { Slider as default } from 'element-ui' }
declare module 'element-ui/lib/checkbox' { export { Checkbox as default } from 'element-ui' }
declare module 'element-ui/lib/color-picker' { export { ColorPicker as default } from 'element-ui' }
declare module 'element-ui/lib/col' { export { Col as default } from 'element-ui' }
declare module 'element-ui/lib/row' { export { Row as default } from 'element-ui' }
declare module 'element-ui/lib/tree' { export { Tree as default } from 'element-ui' }
declare module 'element-ui/lib/autocomplete' { export { Autocomplete as default } from 'element-ui' }
declare module 'element-ui/lib/switch' { export { Switch as default } from 'element-ui' }
declare module 'element-ui/lib/select' { export { Select as default } from 'element-ui' }
declare module 'element-ui/lib/option' { export { Option as default } from 'element-ui' }
declare module 'element-ui/lib/radio' { export { Radio as default } from 'element-ui' }
declare module 'element-ui/lib/radio-group' { export { RadioGroup as default } from 'element-ui' }
declare module 'element-ui/lib/table' { export { Table as default } from 'element-ui' }
declare module 'element-ui/lib/table-column' { export { TableColumn as default } from 'element-ui' }
declare module 'element-ui/lib/tabs' { export { Tabs as default } from 'element-ui' }
declare module 'element-ui/lib/tab-pane' { export { TabPane as default } from 'element-ui' }
declare module 'element-ui/lib/input' { export { Input as default } from 'element-ui' }
