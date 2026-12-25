import type { FontMode, ThemeMode } from "../types/blog";

export interface SiteConfig {
  title: string;
  homeTitle: string;
  homeDescription: string;
  siteUrl: string;
  tagline: string;
  author: string;
  copyrightYear: string;
  defaultFont: FontMode;
  defaultTheme: ThemeMode;
  defaultFx: boolean;
}

export const SITE_CONFIG: SiteConfig = {
  title: "JUNJUN",
  homeTitle: "JUNJUN // ARCHIVE",
  homeDescription: "君君的个人博客 —— 存放技术笔记、学习记录与一些日常随想。",
  siteUrl: "https://junjun-blog-7y4.pages.dev/",
  tagline: "NIGHT ARCHIVE // PERSONAL TECHNICAL & ESSAY TERMINAL",
  author: "JUNJUN",
  copyrightYear: "2026",
  defaultFont: "kinghwa",
  defaultTheme: "dark",
  defaultFx: true,
};
