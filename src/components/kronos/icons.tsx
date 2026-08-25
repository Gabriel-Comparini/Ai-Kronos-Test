import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function base(props: IconProps): IconProps {
  return {
    width: 16,
    height: 16,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    ...props,
  };
}

export function IconGrid(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="1.5" y="1.5" width="13" height="13" rx="2" />
      <path d="M1.5 5.5h13M1.5 9.5h13M6.17 5.5v9M10.83 5.5v9" />
    </svg>
  );
}

export function IconCalendar(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="1.5" y="2.5" width="13" height="12" rx="2" />
      <path d="M1.5 6h13M5 1v3M11 1v3" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}

export function IconPencil(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m11.2 2.1 2.7 2.7L5.4 13.3l-3.3.6.6-3.3zM9.9 3.4l2.7 2.7" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 4h11M6.5 2.5h3M5.5 4v-.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V4M4 4l.7 8.6a1.5 1.5 0 0 0 1.5 1.4h3.6a1.5 1.5 0 0 0 1.5-1.4L12 4M6.6 7v4M9.4 7v4" />
    </svg>
  );
}

export function IconUsers(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="6" cy="5.5" r="2.5" />
      <path d="M1.5 13.5c.6-2.4 2.3-3.5 4.5-3.5s3.9 1.1 4.5 3.5M10.5 3.4a2.5 2.5 0 0 1 0 4.2M11.7 10.3c1.4.5 2.4 1.5 2.8 3.2" />
    </svg>
  );
}

export function IconBook(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 3.5C6.8 2.4 4.9 2 2 2v10.5c2.9 0 4.8.4 6 1.5 1.2-1.1 3.1-1.5 6-1.5V2c-2.9 0-4.8.4-6 1.5zM8 3.5V14" />
    </svg>
  );
}

export function IconLayers(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m8 1.8 6.2 3.4L8 8.6 1.8 5.2z" />
      <path d="m2.5 8.4 5.5 3 5.5-3M2.5 11.4l5.5 3 5.5-3" />
    </svg>
  );
}

export function IconClock(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 4.5V8l2.4 1.6" />
    </svg>
  );
}

export function IconWand(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m13.7 2.3-8.4 8.4M12 2.5l.4-1 .4 1 1 .4-1 .4-.4 1-.4-1-1-.4zM3 9.5l.3-.8.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3zM14 9l.25-.66L14.5 9l.66.25-.66.25-.25.66-.25-.66L13.34 9z" />
      <path d="m9.5 6.5 1.6 1.6-7 7L2.5 13.5z" transform="translate(0 -1)" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 2v8M4.8 7 8 10.2 11.2 7M2.5 13.5h11" />
    </svg>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 1.8 15 14H1zM8 6v3.6M8 11.6v.1" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m2.8 8.4 3.4 3.4 7-7.6" />
    </svg>
  );
}

export function IconX(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
    </svg>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m3.5 6 4.5 4.5L12.5 6" />
    </svg>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 8h11M9.5 4l4 4-4 4" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </svg>
  );
}

export function IconLogout(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 5.5 13 8l-2.5 2.5M13 8H6" />
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
    </svg>
  );
}

export function IconSave(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 2.5h9l2 2v9h-11zM5 2.5V6h5V2.5M4.5 13.5V10h7v3.5" />
    </svg>
  );
}

export function IconMove(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 1.5v13M1.5 8h13M8 1.5 6 3.5M8 1.5l2 2M8 14.5l-2-2M8 14.5l2-2M1.5 8l2-2M1.5 8l2 2M14.5 8l-2-2M14.5 8l-2 2" />
    </svg>
  );
}

export function IconArchive(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="1.5" y="2.5" width="13" height="3.5" rx="1" />
      <path d="M2.8 6v7a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1V6M6 8.5h4" />
    </svg>
  );
}

export function IconFile(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 1.5H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5.5zM9 1.5v4h4" />
    </svg>
  );
}
