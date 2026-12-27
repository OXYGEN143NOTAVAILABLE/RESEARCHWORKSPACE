import { BookOpen } from 'lucide-react';

export function WorkspaceMark({ light = false }: { light?: boolean }) {
  return <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${light ? 'bg-[#e9e9ce] text-[#183832]' : 'bg-[#183832] text-[#f4f3e3]'}`} aria-hidden="true"><BookOpen className="size-5" strokeWidth={1.65} /></span>;
}

export function PaperIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 270" className={className} aria-hidden="true" fill="none">
      <path d="M14 215h390M14 53h390M54 20v232M366 20v232" stroke="#92a99a" strokeOpacity=".28" strokeDasharray="3 5" />
      <circle cx="232" cy="130" r="98" stroke="#92a99a" strokeOpacity=".45" />
      <circle cx="232" cy="130" r="119" stroke="#92a99a" strokeOpacity=".22" />
      <path d="M111 94 249 63l35 154-138 31z" fill="#42665a" stroke="#9fb5a4" />
      <path d="M180 53 318 80l-30 154-138-27z" fill="#b7c5aa" stroke="#d3d9ba" />
      <path d="M165 28h113l33 33v149H165z" fill="#eeeedd" stroke="#344e44" strokeWidth="1.5" />
      <path d="M278 28v33h33" fill="#ccd6bf" stroke="#344e44" strokeWidth="1.5" />
      <path d="M186 58h48M186 71h63" stroke="#38594c" strokeWidth="2" />
      <path d="M186 91h96M186 101h87M186 111h93M186 121h62" stroke="#7e9481" />
      <rect x="186" y="139" width="95" height="48" rx="2" fill="#dee5d2" stroke="#9cae99" />
      <path d="M196 176h75m-75 0v-28m6 22 17-10 13 5 18-13 17-6" stroke="#436c59" strokeWidth="1.4" />
      <circle cx="250" cy="152" r="2" fill="#436c59" />
      <path d="M329 106h61m-30-30v61M81 150h28m-14-14v28M323 227h23m-12-12v23" stroke="#c1c9a0" strokeLinecap="round" />
      <circle cx="360" cy="106" r="13" stroke="#c1c9a0" />
      <circle cx="95" cy="150" r="3" fill="#c1c9a0" />
    </svg>
  );
}
