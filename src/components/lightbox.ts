import { Panzoom } from '@fancyapps/ui/dist/panzoom'
import '@fancyapps/ui/dist/panzoom/panzoom.css'
import { zh_CN } from '@fancyapps/ui/dist/panzoom/l10n/zh_CN'
import { zh_TW } from '@fancyapps/ui/dist/panzoom/l10n/zh_TW'

export function initImage(container: HTMLElement, locale: string) {
  const l10n = locale === 'zh-CN' ? zh_CN : locale === 'zh-TW' ? zh_TW : undefined
  return Panzoom(container, l10n ? { l10n } : {}).init()
}
