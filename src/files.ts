export type FileItem = { name: string; isDir: boolean; size: number; modTime: number }
export type SortKey = 'name' | 'size' | 'modTime'
const extensions = {
  image: 'png jpeg jpg gif svg webp avif bmp ico jfif apng',
  video: 'mp4 m4v mkv webm mov rmvb avi ogv mpg mpeg',
  audio: 'mp3 flac aac acc wav ogg m4a opus oga weba',
  pdf: 'pdf',
  word: 'doc docx odt rtf pages',
  sheet: 'xls xlsx ods numbers',
  slides: 'ppt pptx odp key',
  text: 'txt log csv md srt vtt toml ini yaml yml xml',
  code: 'html htm c h cpp java dart vue css js jsx ts tsx go json php swift py ruby rb cs sql sh rs kt scss',
  archive: 'zip rar 7z tar gz bz2 xz tgz dmg iso',
  torrent: 'torrent bt',
}
export type Kind = keyof typeof extensions | 'folder' | 'other'
export type Category = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other'
const types = new Map<string, Kind>()
for (const [key, value] of Object.entries(extensions))
  for (const ext of value.split(' ')) types.set(ext, key as Kind)
export function kind(item: FileItem): Kind {
  if (item.isDir) return 'folder'
  return types.get(item.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase() ?? '') ?? 'other'
}
export function category(item: FileItem) {
  const type = kind(item)
  switch (type) {
    case 'pdf':
    case 'word':
    case 'sheet':
    case 'slides':
    case 'text':
    case 'code':
      return 'document'
    case 'torrent':
      return 'other'
    default:
      return type
  }
}
export function visibleItems(
  items: FileItem[],
  filter: Category | null,
  query: string,
  hidden: boolean,
  sort: SortKey,
  desc: boolean,
  locale: string,
) {
  const term = query.trim().toLocaleLowerCase(locale)
  const compare = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }).compare
  return items
    .filter(
      (item) =>
        (hidden || !item.name.startsWith('.')) &&
        (!filter || category(item) === filter) &&
        item.name.toLocaleLowerCase(locale).includes(term),
    )
    .sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
      const diff = sort === 'name' ? compare(a.name, b.name) : a[sort] - b[sort]
      return (desc ? -diff : diff) || compare(a.name, b.name)
    })
}
export function size(bytes: number) {
  const i = bytes === 0 ? 0 : Math.min(5, Math.floor(Math.log(bytes) / Math.log(1024)))
  return Number((bytes / 1024 ** i).toFixed(2)) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB', 'PB'][i]
}
export function join(parts: string[]) {
  return '/' + parts.join('/')
}
