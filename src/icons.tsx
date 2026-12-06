import type { ReactNode } from 'react'

function Icon({ size = 20, stroke = 2, children }: { size?: number; stroke?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}
type P = { size?: number }

export const IconBack = ({ size }: P) => <Icon size={size}><path d="M15 5l-7 7 7 7" /></Icon>
export const IconPlus = ({ size }: P) => <Icon size={size} stroke={2.3}><path d="M12 5v14M5 12h14" /></Icon>
export const IconClose = ({ size }: P) => <Icon size={size} stroke={2.2}><path d="M6 6l12 12M18 6 6 18" /></Icon>
export const IconSearch = ({ size }: P) => <Icon size={size}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>
export const IconClipboard = ({ size }: P) => (
  <Icon size={size}><rect x="8" y="3" width="8" height="4" rx="1.5" /><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" /></Icon>
)
export const IconUpload = ({ size }: P) => <Icon size={size}><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></Icon>
export const IconCamera = ({ size }: P) => <Icon size={size}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Icon>
export const IconShare = ({ size }: P) => <Icon size={size}><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></Icon>
export const IconDownload = ({ size }: P) => <Icon size={size}><path d="M12 4v12M7 11l5 5 5-5" /><path d="M5 20h14" /></Icon>
export const IconCopy = ({ size }: P) => (
  <Icon size={size} stroke={2.2}><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></Icon>
)
export const IconTrash = ({ size }: P) => <Icon size={size}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Icon>
export const IconMove = ({ size }: P) => (
  <Icon size={size}><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><path d="M17.5 14v7M14 17.5h7" /></Icon>
)
export const IconLink = ({ size }: P) => (
  <Icon size={size}><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1" /><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" /></Icon>
)
export const IconExternal = ({ size }: P) => <Icon size={size}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Icon>
export const IconExpand = ({ size }: P) => <Icon size={size}><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></Icon>
export const IconFile = ({ size }: P) => <Icon size={size}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></Icon>
export const IconPencil = ({ size }: P) => <Icon size={size}><path d="M4 20h4L19 9l-4-4L4 16z" /></Icon>
export const IconMore = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
)
export const IconPlay = ({ size = 14 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
)
export const IconPause = ({ size = 14 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>
)
export const IconFolder = ({ size }: P) => <Icon size={size}><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" /></Icon>
export const IconChevronDown = ({ size }: P) => <Icon size={size} stroke={2.2}><path d="m6 9 6 6 6-6" /></Icon>
