import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 20): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
});

export const IconMenu = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconX = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const IconPlus = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M12 5v14M5 12h14" /></svg>);
export const IconMinus = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M5 12h14" /></svg>);
export const IconBack = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
export const IconMore = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></svg>);
export const IconSend = ({ size, ...p }: P) => (<svg {...base(size)} {...p} fill="currentColor" stroke="none"><path d="M21.4 2.6a1 1 0 0 0-1.06-.22L3.1 9.1a1 1 0 0 0 .05 1.88l7.03 2.34 2.34 7.03a1 1 0 0 0 1.88.05l6.72-17.24a1 1 0 0 0-.22-1.06z" /></svg>);
export const IconCart = ({ size, ...p }: P) => (<svg {...base(size)} {...p} strokeWidth={2.2}><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.46-1.15L20.5 8H6.2" /><path d="M10 8.5v4M13.5 8.5v4M17 8.5v4" /><circle cx="9.5" cy="19.5" r="1.3" fill="currentColor" /><circle cx="17" cy="19.5" r="1.3" fill="currentColor" /></svg>);
export const IconChats = ({ size, ...p }: P) => (<svg {...base(size)} {...p} strokeWidth={2}><path d="M7 4.5h9a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-4l-4 3v-3H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3z" fill="currentColor" fillOpacity=".12" /><path d="M8.5 9.5h6M8.5 12.5h4" /></svg>);
export const IconBubble = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M12 20a8 8 0 1 0-7.1-4.3L4 20l4.4-.9A8 8 0 0 0 12 20z" /><circle cx="8.5" cy="12" r=".6" fill="currentColor" /><circle cx="12" cy="12" r=".6" fill="currentColor" /><circle cx="15.5" cy="12" r=".6" fill="currentColor" /></svg>);
export const IconSpeaker = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></svg>);
export const IconMute = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" /><path d="M16 10l4 4M20 10l-4 4" /></svg>);
export const IconMic = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>);
export const IconStar = ({ size, ...p }: P) => (<svg {...base(size)} {...p} fill="currentColor" stroke="none"><path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.1l-5.62 2.97 1.07-6.27L2.9 9.4l6.3-.9z" /></svg>);
export const IconClock = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
export const IconRoute = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><circle cx="12" cy="12" r="9" /><path d="M8 9.5h5.5a2 2 0 0 1 0 4h-3a2 2 0 0 0 0 4H16" /></svg>);
export const IconPlay = ({ size, ...p }: P) => (<svg {...base(size)} {...p} fill="currentColor" stroke="none"><path d="M8 5.5v13l10.5-6.5z" /></svg>);
export const IconCheck = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
export const IconSearch = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>);
export const IconChevron = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M7 10l5 5 5-5" /></svg>);
export const IconBolt = ({ size, ...p }: P) => (<svg {...base(size)} {...p} fill="#facc15" stroke="none"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>);
export const IconTrash = ({ size, ...p }: P) => (<svg {...base(size)} {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>);
