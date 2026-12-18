"use client";

import {
  File,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Music,
  Presentation,
} from "lucide-react";

import { CATEGORY_META, FileBadgeInfo, FileCategory } from "@/lib/privacy";

export function CategoryIcon({
  category,
  className = "h-3.5 w-3.5",
}: {
  category: FileCategory;
  className?: string;
}) {
  const color = CATEGORY_META[category].iconClass;

  switch (category) {
    case "photos":
      return <ImageIcon className={`${className} ${color} shrink-0`} />;
    case "video":
      return <Film className={`${className} ${color} shrink-0`} />;
    case "docs":
      return <FileText className={`${className} ${color} shrink-0`} />;
    case "other":
      return <Layers className={`${className} ${color} shrink-0`} />;
  }
}

export function FileTypeIcon({
  badge,
  className = "h-5 w-5",
}: {
  badge: FileBadgeInfo;
  className?: string;
}) {
  const color = badge.colorClass;

  switch (badge.kind) {
    case "image":
      return <ImageIcon className={`${className} ${color} shrink-0`} />;
    case "video":
      return <Film className={`${className} ${color} shrink-0`} />;
    case "audio":
      return <Music className={`${className} ${color} shrink-0`} />;
    case "sheet":
      return <FileSpreadsheet className={`${className} ${color} shrink-0`} />;
    case "slide":
      return <Presentation className={`${className} ${color} shrink-0`} />;
    case "doc":
    case "pdf":
    case "text":
      return <FileText className={`${className} ${color} shrink-0`} />;
    case "code":
      return <FileCode2 className={`${className} ${color} shrink-0`} />;
    default:
      return <File className={`${className} ${color} shrink-0`} />;
  }
}
