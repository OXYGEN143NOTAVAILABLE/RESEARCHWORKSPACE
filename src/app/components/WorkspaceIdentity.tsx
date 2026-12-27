import { BookOpen } from 'lucide-react';

export function WorkspaceMark({ light = false }: { light?: boolean }) {
  return <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${light ? 'bg-accent text-accent-foreground' : 'bg-primary text-primary-foreground'}`} aria-hidden="true"><BookOpen className="size-5" strokeWidth={1.65} /></span>;
}

export function PaperIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 270" className={className} aria-hidden="true" fill="none">
      <path d="M14 215h390M14 53h390M54 20v232M366 20v232" stroke="var(--muted-foreground)" strokeOpacity=".28" strokeDasharray="3 5" />
      <circle cx="232" cy="130" r="98" stroke="var(--muted-foreground)" strokeOpacity=".35" />
      <circle cx="232" cy="130" r="119" stroke="var(--muted-foreground)" strokeOpacity=".2" />
      <path d="M111 94 249 63l35 154-138 31z" fill="#6d7e92" stroke="#4d5f74" />
      <path d="M180 53 318 80l-30 154-138-27z" fill="#cbbbaa" stroke="#9b8c7d" />
      <path d="M165 28h113l33 33v149H165z" fill="#fffaf2" stroke="#495566" strokeWidth="1.5" />
      <path d="M278 28v33h33" fill="#e7ddd0" stroke="#495566" strokeWidth="1.5" />
      <path d="M186 58h48M186 71h63" stroke="#35485f" strokeWidth="2" />
      <path d="M186 91h96M186 101h87M186 111h93M186 121h62" stroke="#7b7d80" />
      <rect x="186" y="139" width="95" height="48" rx="2" fill="#e5ebf2" stroke="#a3adba" />
      <path d="M196 176h75m-75 0v-28m6 22 17-10 13 5 18-13 17-6" stroke="#496684" strokeWidth="1.4" />
      <circle cx="250" cy="152" r="2" fill="#496684" />
      <path d="M329 106h61m-30-30v61M81 150h28m-14-14v28M323 227h23m-12-12v23" stroke="var(--muted-foreground)" strokeOpacity=".65" strokeLinecap="round" />
      <circle cx="360" cy="106" r="13" stroke="var(--muted-foreground)" strokeOpacity=".65" />
      <circle cx="95" cy="150" r="3" fill="var(--muted-foreground)" />
    </svg>
  );
}
