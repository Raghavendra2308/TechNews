import { useEffect, useMemo, useRef, useState } from 'react'
import { useNewsDashboard } from './useNewsDashboard'
import type { NewsFilters } from './newsApi'
import type { NewsArticle } from './news.types'

const LATEST_PAGE_SIZE = 3
const configuredLatestInterval = Number(import.meta.env.VITE_LATEST_ROTATION_INTERVAL_MS)
const LATEST_ROTATION_INTERVAL_MS =
  Number.isFinite(configuredLatestInterval) && configuredLatestInterval >= 1_000
    ? configuredLatestInterval
    : 15_000

const CATEGORY_LABELS: Record<string, string> = {
  'Tech Business & Industry': 'Tech Business',
  'Software & Platforms': 'Software',
  'Gadgets & Cybersecurity': 'Cybersecurity & Gadgets',
  'Gadgets &Consumer Electronics': 'Gadgets',
  'Emerging Technology & Research': 'Science & Innovation',
}

const getCategoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? category

const ui = {
  dashboard:
    'relative mx-auto grid h-[100dvh] min-h-screen w-full max-w-[2560px] grid-rows-[auto_auto_minmax(min-content,1fr)_auto_minmax(min-content,0.69fr)_auto] gap-[clamp(12px,1.25vh,18px)] overflow-visible px-[clamp(22px,2.4vw,46px)] py-[clamp(16px,1.8vh,24px)] max-[1100px]:h-auto max-[1100px]:grid-rows-[auto_auto_auto_auto_auto] max-[680px]:gap-[14px] max-[680px]:p-[14px] tv:h-[100dvh] tv:min-h-0 tv:max-h-[100dvh] tv:grid-rows-[52px_52px_minmax(0,1.18fr)_46px_minmax(240px,0.7fr)_16px] tv:gap-[10px] tv:overflow-hidden tv:px-[34px] tv:pt-4 tv:pb-3',
  masthead:
    'sticky top-0 z-20 row-start-1 flex min-h-[52px] items-center justify-between gap-6 bg-[#030712] max-[1100px]:static max-[1100px]:row-auto max-[1100px]:grid max-[1100px]:grid-cols-[minmax(0,1fr)_auto] max-[1100px]:grid-rows-[auto_auto] max-[1100px]:gap-y-[10px] max-[680px]:grid-cols-[minmax(0,1fr)_auto] tv:min-h-0 tv:gap-[18px]',
  brand:
    'flex min-w-0 items-center gap-[clamp(10px,1vw,20px)] whitespace-nowrap max-[1100px]:gap-2 max-[680px]:gap-[6px] tv:gap-3',
  companyLogo:
    'h-[clamp(40px,3vw,56px)] w-auto shrink-0 object-contain max-[680px]:h-10 tv:h-[60px]',
  brandDivider:
    'h-8 w-px bg-[rgba(167,193,229,0.35)] max-[1100px]:hidden',
  brandName:
    'text-[clamp(25px,2.5vw,46px)] font-[850] tracking-[-0.06em] max-[680px]:text-[22px] tv:text-[40px]',
  brandAccent: 'text-[#08bdea]',
  headerFilters:
    'mx-auto flex min-w-[220px] max-w-[520px] flex-[1_1_390px] items-center gap-[10px] max-[1100px]:col-span-full max-[1100px]:row-start-2 max-[1100px]:m-0 max-[1100px]:w-full max-[1100px]:max-w-none max-[680px]:h-[42px] max-[680px]:gap-[7px] tv:max-w-[460px] tv:basis-[320px]',
  searchControl:
    'flex h-11 min-w-0 flex-1 items-center gap-[9px] rounded-xl border border-[#263952] bg-[rgba(8,17,33,0.88)] px-3 text-[#a7bdd9] max-[680px]:h-[42px] max-[680px]:px-[9px] tv:h-10',
  searchGlyph: 'text-2xl leading-none text-[#22caff]',
  searchInput:
    'w-full min-w-0 border-0 bg-transparent text-[clamp(13px,0.9vw,17px)] text-[#f5f8ff] outline-none placeholder:text-[#91a1b9] max-[680px]:text-sm',
  clearSearch:
    'border-0 bg-transparent text-[23px] text-[#bdcbe0]',
  sourceControl:
    'flex h-11 shrink-0 items-center rounded-xl border border-[#263952] bg-[rgba(8,17,33,0.88)] px-[10px] text-[#a7bdd9] tv:h-10 max-[680px]:h-[42px] max-[680px]:px-2',
  sourceSelect:
    'max-w-[clamp(100px,10vw,175px)] border-0 bg-transparent text-[clamp(12px,0.86vw,16px)] text-[#f1f6ff] outline-none [&>option]:bg-[#07101f] [&>option]:text-[#f1f6ff] max-[680px]:max-w-28 max-[680px]:text-xs',
  liveClock:
    'flex shrink-0 items-center gap-[clamp(12px,1.6vw,30px)] max-[1100px]:gap-[10px] max-[680px]:gap-2 tv:gap-[18px]',
  liveBadge:
    'inline-flex items-center gap-[10px] whitespace-nowrap rounded-[9px] bg-[linear-gradient(110deg,#ed101b,#d50035)] px-4 py-2 text-[clamp(13px,1.2vw,22px)] font-[850] shadow-[0_0_20px_rgba(255,0,52,0.25)] max-[680px]:px-[9px] max-[680px]:py-[7px] max-[680px]:text-[10px] tv:px-3 tv:py-[7px] tv:text-[17px]',
  liveBadgeError: 'bg-[#a51930]',
  liveDot:
    'h-[10px] w-[10px] rounded-full bg-white shadow-[0_0_8px_white] max-[680px]:h-[7px] max-[680px]:w-[7px]',
  clockDivider:
    'h-8 w-px bg-[rgba(167,193,229,0.35)] max-[680px]:hidden',
  firstClockDivider: 'max-[1100px]:hidden',
  dateLabel:
    'whitespace-nowrap text-[clamp(15px,1.45vw,27px)] font-[650] text-[#edf4ff] max-[680px]:hidden tv:text-xl',
  timeLabel:
    'min-w-[6.4ch] whitespace-nowrap text-[clamp(21px,2.15vw,40px)] font-[780] text-[#f8fbff] max-[680px]:min-w-0 max-[680px]:text-base tv:text-[30px]',
  categoryStrip:
    'row-start-2 flex min-w-0 items-center gap-2 max-[1100px]:row-auto max-[680px]:-mx-[14px] max-[680px]:px-1',
  categoryNav:
    'flex min-h-[60px] min-w-0 flex-1 items-center gap-[clamp(10px,1.1vw,22px)] overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[1100px]:min-h-[52px] max-[680px]:px-0 tv:min-h-0 tv:gap-3',
  categoryScroll:
    'h-11 w-10 shrink-0 rounded-xl border border-[#23344c] bg-[#101a2b] text-[30px] leading-[0.8] text-[#ddecff] max-[1100px]:h-10 max-[1100px]:w-[35px] tv:h-[42px] tv:w-[38px]',
  categoryButton:
    'flex min-h-[54px] shrink-0 items-center justify-center gap-[clamp(8px,0.8vw,15px)] whitespace-nowrap rounded-[20px] border border-[#23344c] bg-[rgba(5,12,26,0.78)] px-[clamp(16px,1.55vw,30px)] text-[clamp(14px,1.32vw,24px)] font-bold text-[#f0f5fc] transition-[border-color,background-color,box-shadow] duration-[180ms] hover:border-[#168dff] hover:bg-[rgba(11,43,82,0.72)] [&>span]:text-[1.18em] [&>span]:text-[#e4f6ff] max-[1100px]:min-h-11 max-[1100px]:rounded-[14px] max-[1100px]:px-[14px] tv:min-h-[46px] tv:px-[19px] tv:text-[19px]',
  categorySelected:
    'border-[#13d5ff] bg-[linear-gradient(115deg,#0766ff,#1346e9)] shadow-[0_0_9px_#009dff,0_0_25px_rgba(0,127,255,0.5),inset_0_0_14px_rgba(83,227,255,0.24)]',
  refreshButton:
    'ml-auto flex h-[49px] w-[49px] shrink-0 items-center justify-center rounded-[15px] border border-[#23344c] bg-[#101a2b] text-[26px] text-[#eaf5ff] disabled:cursor-wait disabled:opacity-[0.65] tv:h-[42px] tv:w-[42px]',
  refreshGlyph: 'inline-block',
  refreshSpinning: 'animate-refresh-spin',
  featureLayout:
    'row-start-3 flex min-h-[520px] items-stretch gap-[clamp(18px,2vw,38px)] max-[1100px]:row-auto max-[1100px]:min-h-[530px] min-[681px]:max-[860px]:min-h-0 min-[681px]:max-[860px]:flex-col max-[680px]:min-h-0 max-[680px]:flex-col max-[680px]:items-stretch short:min-h-[clamp(360px,58vh,480px)] tv:min-h-0 tv:gap-6',
  featureCard:
    'relative grid min-h-min flex-[1_1_70%] min-w-0 overflow-hidden rounded-[clamp(17px,1.4vw,27px)] border-2 border-transparent bg-[linear-gradient(#07101f,#07101f)_padding-box,linear-gradient(130deg,#00c9ff_0%,#0072ff_62%,#4650ff_100%)_border-box] shadow-[0_0_12px_rgba(0,149,255,0.22)] min-[681px]:max-[860px]:min-h-[410px] min-[681px]:max-[860px]:flex-none max-[680px]:min-h-[360px] max-[680px]:flex-none tv:min-h-0',
  articleImage:
    'overflow-hidden bg-[radial-gradient(circle_at_72%_34%,rgba(0,203,255,0.38),transparent_24%),linear-gradient(135deg,#102b56,#07101e_56%,#162459)] after:absolute after:inset-0 after:bg-[linear-gradient(135deg,transparent_40%,rgba(2,8,24,0.42))] after:content-[""]',
  articleImageImg: 'block h-full w-full object-cover',
  imageFallback:
    'absolute inset-0 grid place-items-center text-[clamp(45px,8vw,150px)] font-black tracking-[-0.1em] text-[rgba(55,206,255,0.55)]',
  featureImage: 'absolute inset-0 rounded-[inherit]',
  chipArt:
    'absolute left-1/2 top-[clamp(8px,1.2vw,16px)] h-auto w-[clamp(54px,7vw,124px)] -translate-x-1/2 opacity-[0.26] drop-shadow-[0_0_12px_rgba(0,190,255,0.28)] max-[680px]:top-[6px] max-[680px]:w-12 max-[680px]:opacity-20',
  featureChipArt:
    'left-auto right-[5%] top-1/2 w-[clamp(120px,13vw,230px)] -translate-y-1/2 opacity-[0.36] max-[680px]:right-[6%] max-[680px]:top-1/2 max-[680px]:w-[72px] max-[680px]:-translate-y-1/2 max-[680px]:opacity-[0.16]',
  featureShade:
    'pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(90deg,rgba(2,8,20,0.96)_0%,rgba(2,8,20,0.81)_39%,rgba(2,8,20,0.2)_76%,rgba(2,8,20,0.08)_100%),linear-gradient(0deg,rgba(2,8,20,0.82),transparent_54%)] max-[680px]:bg-[linear-gradient(0deg,rgba(2,8,20,0.98),rgba(2,8,20,0.38)_86%),linear-gradient(90deg,rgba(2,8,20,0.3),transparent)]',
  featureContent:
    'relative z-[1] col-start-1 row-start-1 flex min-w-0 flex-col items-start justify-end gap-[clamp(10px,1.1vh,16px)] p-[clamp(24px,3vw,58px)] tv:gap-[10px] tv:p-[34px]',
  featureKicker:
    'inline-flex -skew-x-[9deg] items-center gap-[9px] bg-[linear-gradient(105deg,#00b8ed,#075cf4_82%)] px-[15px] py-2 text-[clamp(13px,1.3vw,24px)] font-[850] italic text-white tv:px-3 tv:py-[6px] tv:text-lg',
  featureMark: 'w-[5px] self-stretch bg-white',
  featureCategory:
    'max-w-full [overflow-wrap:anywhere] text-[clamp(13px,1.25vw,23px)] font-extrabold uppercase tracking-[0.11em] text-[#38e4ff] tv:text-lg',
  featureTitle:
    'm-0 min-w-0 max-w-[76%] [overflow-wrap:anywhere] text-[clamp(34px,3.45vw,66px)] font-[830] leading-[1.08] tracking-[-0.045em] text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.45)] max-[680px]:max-w-full max-[680px]:text-[clamp(30px,8vw,43px)] tv:text-[clamp(42px,3vw,58px)] tv:leading-[1.06]',
  articleMeta:
    'flex min-w-0 max-w-full flex-wrap items-center gap-3 text-[clamp(12px,1.08vw,20px)] font-[540] text-[#cad7e8] tv:gap-[9px] tv:text-[15px]',
  metaSource:
    'max-w-full [overflow-wrap:anywhere] font-bold text-[#f5f8fc]',
  metaDivider:
    'h-[1.05em] w-px shrink-0 bg-[rgba(181,207,240,0.45)]',
  metaTime: 'whitespace-nowrap',
  trendingPanel:
    'relative grid min-h-min flex-[0_0_29%] grid-rows-[auto_minmax(0,1fr)] rounded-[clamp(17px,1.4vw,27px)] border-2 border-transparent bg-[linear-gradient(155deg,rgba(48,18,111,0.78)_0%,rgba(8,14,31,0.98)_50%,rgba(4,16,29,0.98)_100%)_padding-box,linear-gradient(145deg,#ae38ff,#5863ff_52%,#16b6ff)_border-box] p-[clamp(16px,1vw,20px)] shadow-[0_0_19px_rgba(115,44,255,0.24)] max-[1100px]:min-h-min max-[1100px]:basis-[34%] min-[681px]:max-[860px]:min-h-min min-[681px]:max-[860px]:flex-none max-[680px]:min-h-min max-[680px]:flex-none short:min-h-0 tv:grid-rows-[auto_minmax(0,1fr)] tv:px-[18px] tv:py-4',
  trendingHeading:
    'flex shrink-0 items-center gap-[13px] pb-[clamp(12px,1.5vh,20px)] tv:gap-[10px] tv:pb-[10px]',
  flame:
    'text-[clamp(28px,2.8vw,52px)] text-[#ff6a30] [filter:drop-shadow(0_0_12px_rgba(255,103,44,0.58))] tv:text-[38px]',
  trendingTitle:
    'm-0 text-[clamp(22px,2.1vw,40px)] font-[820] tracking-[-0.035em] tv:text-[30px]',
  trendingSubtitle:
    'mt-[5px] mb-0 text-[clamp(10px,0.84vw,16px)] text-[#b7c1d3] tv:mt-[2px] tv:text-[13px]',
  trendingList:
    'grid min-h-0 grid-rows-[minmax(0,1fr)] list-none m-0 p-0',
  trendItem:
    'hidden min-w-0 border-t border-[rgba(183,197,227,0.29)]',
  trendItemActive:
    'col-start-1 row-start-1 grid min-h-0 min-w-0 border-t border-[rgba(183,197,227,0.29)] animate-trend-enter',
  trendLink:
    'grid min-h-0 min-w-0 grid-cols-[clamp(35px,3.3vw,62px)_minmax(0,1fr)] items-center gap-[clamp(12px,1vw,20px)] px-[2px] py-[10px] tv:grid-cols-[48px_minmax(0,1fr)] tv:gap-[14px] tv:py-2',
  trendRank:
    'grid h-[clamp(35px,3.3vw,62px)] w-[clamp(35px,3.3vw,62px)] shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#9e24f4,#3925d9)] text-[clamp(17px,1.65vw,31px)] font-[850] shadow-[0_0_18px_rgba(122,34,238,0.38)] tv:h-12 tv:w-12 tv:text-2xl',
  trendCopy:
    'grid min-w-0 gap-[6px] tv:gap-[10px]',
  trendTitleText:
    'line-clamp-3 min-w-0 [overflow-wrap:anywhere] text-[clamp(14px,1.2vw,23px)] font-bold leading-[1.18] tv:text-[28px] tv:leading-[1.12] max-[680px]:text-[15px]',
  trendDescription:
    'line-clamp-4 min-w-0 [overflow-wrap:anywhere] text-[clamp(12px,0.95vw,18px)] leading-[1.35] text-[#c4d2e6] tv:text-lg tv:leading-[1.3] max-[680px]:text-sm',
  trendMeta: 'text-[clamp(10px,0.85vw,16px)] tv:text-[15px]',
  panelEmpty:
    'm-auto text-[clamp(14px,1vw,19px)] text-[#a7b3c8]',
  latestEmpty:
    'm-auto text-[clamp(14px,1vw,19px)] text-[#a7b3c8]',
  latestSection:
    'contents max-[1100px]:grid max-[1100px]:gap-[14px]',
  latestHeading:
    'row-start-4 flex min-w-0 items-center gap-5 after:h-[2px] after:flex-1 after:bg-[linear-gradient(90deg,#00aaff,rgba(0,95,235,0.46))] after:content-[""] max-[1100px]:row-auto max-[680px]:gap-1 max-[680px]:after:hidden',
  latestCardTitle:
    'flex shrink-0 items-center gap-[14px] max-[680px]:gap-[6px] tv:gap-[10px]',
  latestGlyph:
    'text-[clamp(28px,2.4vw,46px)] leading-none text-[#08abff] [text-shadow:0_0_15px_rgba(0,166,255,0.65)] tv:text-[38px]',
  latestHeadingText:
    'm-0 whitespace-nowrap text-[clamp(23px,2.15vw,40px)] font-[820] tracking-[-0.04em] max-[680px]:text-[19px] tv:text-[34px]',
  latestControls:
    'ml-auto flex shrink-0 items-center gap-[9px] max-[680px]:gap-[5px] tv:gap-[7px]',
  pageCount:
    'mr-[5px] text-[clamp(13px,1.15vw,21px)] font-[650] max-[680px]:mr-px max-[680px]:text-[11px] tv:text-[17px]',
  pageCountDivider: 'text-[#8593a9]',
  pageButton:
    'h-[clamp(34px,2.9vw,54px)] w-[clamp(34px,2.9vw,54px)] rounded-[14px] border border-[#1c2a40] bg-[#121b2b] text-[clamp(26px,2.5vw,48px)] leading-[0.8] text-[#eaf5ff] disabled:cursor-default disabled:opacity-[0.45] max-[680px]:h-[30px] max-[680px]:w-[30px] max-[680px]:rounded-[9px] max-[680px]:text-[25px] tv:h-10 tv:w-10 tv:rounded-[11px] tv:text-[34px]',
  nextPageButton:
    'border-[#13c5ff] bg-[linear-gradient(135deg,#06c5ff,#086dff)] shadow-[0_0_16px_rgba(0,149,255,0.3)]',
  latestGrid:
    'row-start-5 grid min-h-min grid-cols-3 auto-rows-fr gap-[clamp(14px,1.35vw,26px)] animate-cards-in max-[1100px]:row-auto max-[1100px]:min-h-min max-[1100px]:grid-cols-2 max-[680px]:grid-cols-1 tv:min-h-0 tv:grid-cols-3 tv:auto-rows-[minmax(0,1fr)] tv:gap-[18px]',
  latestCard:
    'relative flex min-h-min min-w-0 items-stretch overflow-hidden rounded-[clamp(17px,1.4vw,27px)] border-2 border-transparent bg-[linear-gradient(#07101f,#07101f)_padding-box,linear-gradient(130deg,#00c9ff_0%,#0072ff_62%,#4650ff_100%)_border-box] shadow-[0_0_14px_rgba(0,134,255,0.19)] nth-[2]:bg-[linear-gradient(#100a17,#100a17)_padding-box,linear-gradient(130deg,#ff344d,#e0006a_55%,#8952ff)_border-box] nth-[2]:shadow-[0_0_15px_rgba(255,25,84,0.2)] nth-[3]:bg-[linear-gradient(#09101d,#09101d)_padding-box,linear-gradient(130deg,#008cff,#5b55ff_70%,#bd38ff)_border-box] max-[680px]:rounded-[15px] tv:min-h-0',
  latestImage:
    'absolute inset-0 z-0 rounded-[inherit]',
  latestCopy:
    'relative z-[2] flex min-w-0 flex-1 flex-col justify-end gap-[clamp(8px,1vh,13px)] p-[clamp(14px,1.2vw,24px)] tv:gap-2 tv:px-[18px] tv:py-[14px]',
  latestCategory:
    'min-w-0 [overflow-wrap:anywhere] text-[clamp(10px,0.94vw,18px)] font-extrabold uppercase tracking-[0.08em] text-[#35dcff] tv:text-sm',
  latestTitle:
    'm-0 min-w-0 [overflow-wrap:anywhere] text-[clamp(17px,1.72vw,33px)] font-[790] leading-[1.12] tracking-[-0.035em] max-[680px]:text-lg tv:text-[27px] tv:leading-[1.1]',
  latestMeta: 'text-[clamp(10px,0.95vw,18px)] tv:text-sm',
  footer:
    'row-start-6 flex min-h-[18px] items-center justify-between text-[clamp(10px,0.76vw,14px)] text-[#8795aa] max-[1100px]:row-auto max-[680px]:text-[9px] tv:text-xs',
  feedAlert:
    'absolute right-[clamp(22px,2.4vw,46px)] left-[clamp(22px,2.4vw,46px)] top-[16%] z-[5] flex items-center justify-between gap-4 rounded-[10px] border border-[rgba(255,79,111,0.55)] bg-[rgba(117,18,41,0.44)] px-4 py-[11px] text-sm text-[#ffe4e9]',
  alertButton:
    'rounded-lg border border-[rgba(90,186,255,0.6)] bg-[rgba(0,118,255,0.22)] px-[13px] py-2 font-bold',
  emptyFeed:
    'row-span-3 row-start-3 grid content-center justify-items-center gap-[10px] text-center max-[1100px]:row-auto',
  emptySignal: 'text-[60px] text-[#00c8ff]',
  emptyTitle:
    'm-0 text-[clamp(26px,2vw,40px)]',
  emptyDescription: 'm-0 text-[#a7b3c8]',
  dashboardLoading:
    'row-span-3 row-start-3 grid min-h-0 grid-cols-[2.3fr_1fr] grid-rows-[1.4fr_1fr] gap-[18px] max-[1100px]:row-auto max-[1100px]:min-h-[540px] max-[680px]:min-h-[760px] max-[680px]:grid-cols-1 max-[680px]:grid-rows-[330px_280px_170px]',
  loadingBlock:
    'rounded-[20px] border border-[#144476] bg-[linear-gradient(100deg,#081528,#101c34,#081528)] [background-size:200%_100%] animate-shimmer',
  loadingFeature: 'row-span-2',
  loadingSecondary: 'col-start-2',
  loadingLatest: 'col-start-2 row-start-2',
} as const

const getArticleKeys = ({ id, url }: NewsArticle): string[] => [
  `id:${id}`,
  ...(url.trim() ? [`url:${url.trim()}`] : []),
]

const formatPublishedAt = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'

  const minutes = Math.round((date.getTime() - Date.now()) / 60_000)
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')

  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')

  return formatter.format(Math.round(hours / 24), 'day')
}

function ArticleImage({
  article,
  variant,
  loading = 'lazy',
  fallback = 'text',
}: {
  article: NewsArticle
  variant: 'feature' | 'latest'
  loading?: 'eager' | 'lazy'
  fallback?: 'text' | 'tech-chip'
}) {
  const imageUrl = article.image?.trim()
  const [failedUrl, setFailedUrl] = useState<string>()

  useEffect(() => {
    setFailedUrl(undefined)
  }, [imageUrl])

  const imageVariant =
    variant === 'feature'
      ? `${ui.featureImage} [&>img]:object-center`
      : `${ui.latestImage} [&::after]:z-[1] [&::after]:bg-[linear-gradient(0deg,rgba(2,8,20,0.96)_0%,rgba(2,8,20,0.78)_52%,rgba(2,8,20,0.28)_100%)] [&>img]:object-cover [&>img]:object-center`

  return (
    <div
      className={`${ui.articleImage} ${imageVariant}`}
      aria-hidden="true"
    >
      {imageUrl && failedUrl !== imageUrl ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className={ui.articleImageImg}
        />
      ) : (
        <span className={`${ui.imageFallback} ${variant === 'latest' && fallback === 'tech-chip' ? 'z-[2]' : ''}`}>
          {fallback === 'tech-chip' ? (
            <svg
              className={`${ui.chipArt} ${variant === 'feature' ? ui.featureChipArt : ''}`}
              viewBox="0 0 180 140"
              aria-hidden="true"
            >
              <g
                fill="none"
                stroke="#43d8ff"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity=".58"
                strokeWidth="2"
              >
                <path d="M90 15v20L63 50H34" />
                <path d="M90 15v14l35 20h22" />
                <path d="M48 82H27l-12 12" />
                <path d="M132 82h20l13 13" />
                <path d="M64 110l-20 13H24" />
                <path d="M116 110l21 13h20" />
              </g>
              <g fill="#7ceaff" fillOpacity=".7">
                <circle cx="34" cy="50" r="3" />
                <circle cx="147" cy="49" r="3" />
                <circle cx="15" cy="94" r="3" />
                <circle cx="165" cy="95" r="3" />
                <circle cx="24" cy="123" r="3" />
                <circle cx="157" cy="123" r="3" />
              </g>
              <path d="m90 34 43 24v45l-43 25-43-25V58Z" fill="#0b1b31" fillOpacity=".82" stroke="#49d8ff" strokeOpacity=".7" strokeWidth="2" />
              <path d="m90 42 35 20-35 20-35-20Z" fill="#19516d" stroke="#88efff" strokeOpacity=".8" strokeWidth="2" />
              <path d="M55 62v37l35 20V82Z" fill="#0d2942" stroke="#38bfe9" strokeOpacity=".6" strokeWidth="2" />
              <path d="M125 62v37l-35 20V82Z" fill="#24204a" stroke="#8f71ec" strokeOpacity=".7" strokeWidth="2" />
              <path d="m90 53 17 10-17 10-17-10Z" fill="#07101f" stroke="#74eaff" strokeOpacity=".75" strokeWidth="2" />
              <text
                x="90"
                y="66"
                fill="#d4f9ff"
                fontFamily="Arial, sans-serif"
                fontSize="10"
                fontWeight="700"
                letterSpacing="1"
                textAnchor="middle"
              >
                AI
              </text>
            </svg>
          ) : (
            'TF'
          )}
        </span>
      )}
    </div>
  )
}

function ArticleMeta({
  article,
  className = '',
  hideDivider = false,
}: {
  article: NewsArticle
  className?: string
  hideDivider?: boolean
}) {
  return (
    <span className={`${ui.articleMeta} ${className}`}>
      <span className={ui.metaSource}>{article.source.name}</span>
      <span
        className={`${ui.metaDivider} ${hideDivider ? 'hidden' : ''}`}
        aria-hidden="true"
      />
      <time className={ui.metaTime} dateTime={article.publishedAt}>
        {formatPublishedAt(article.publishedAt)}
      </time>
    </span>
  )
}

function FeatureStory({ article }: { article: NewsArticle }) {
  return (
    <article className={ui.featureCard} data-article-id={article.id}>
      <ArticleImage
        article={article}
        variant="feature"
        loading="eager"
        fallback="tech-chip"
      />
      <div className={ui.featureShade} />
      <a
        className={ui.featureContent}
        href={article.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Read ${article.title} from ${article.source.name}`}
      >
        <span className={ui.featureKicker}>
          <span className={ui.featureMark} />
          FEATURED
        </span>
        <span className={ui.featureCategory}>
          {article.category ? getCategoryLabel(article.category) : 'Technology'}
        </span>
        <h1 className={ui.featureTitle}>{article.title}</h1>
        <ArticleMeta article={article} />
      </a>
    </article>
  )
}

function TrendingPanel({ articles: trending }: { articles: NewsArticle[] }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const trendingKey = trending.map(({ id, url }) => `${id}:${url}`).join('|')

  useEffect(() => {
    setActiveIndex(0)
  }, [trendingKey])

  useEffect(() => {
    if (trending.length < 2) return

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setActiveIndex((index) => (index + 1) % trending.length)
      }
    }, 10_000)

    return () => window.clearInterval(timer)
  }, [trending.length])

  return (
    <aside className={ui.trendingPanel} aria-label="Trending now">
      <div className={ui.trendingHeading}>
        <span className={ui.flame} aria-hidden="true">✦</span>
        <div>
          <h2 className={ui.trendingTitle}>Trending Now</h2>
          <p className={ui.trendingSubtitle}>Most recent · by published time</p>
        </div>
      </div>
      {trending.length ? (
        <ol className={ui.trendingList}>
          {trending.map((article, index) => (
            <li
              className={index === activeIndex ? ui.trendItemActive : ui.trendItem}
              key={article.id}
            >
              <a className={ui.trendLink} href={article.url} target="_blank" rel="noreferrer">
                <span className={ui.trendRank}>{index + 1}</span>
                <span className={ui.trendCopy}>
                  <strong className={ui.trendTitleText}>{article.title}</strong>
                  {article.description?.trim() && (
                    <span className={ui.trendDescription}>
                      {article.description.trim()}
                    </span>
                  )}
                  <ArticleMeta article={article} className={ui.trendMeta} hideDivider />
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className={ui.panelEmpty}>More stories will appear as the feed updates.</p>
      )}
    </aside>
  )
}

function LatestNews({
  articles,
  page,
  pageCount,
  onPageChange,
}: {
  articles: NewsArticle[]
  page: number
  pageCount: number
  onPageChange: (page: number) => void
}) {
  const visibleArticles = articles.slice(
    page * LATEST_PAGE_SIZE,
    (page + 1) * LATEST_PAGE_SIZE,
  )

  return (
    <section className={ui.latestSection} aria-label="Latest news">
      <div className={ui.latestHeading}>
        <div className={ui.latestTitle}>
          <span className={ui.latestGlyph} aria-hidden="true">▰</span>
          <h2 className={ui.latestHeadingText}>Latest News</h2>
        </div>
        <div className={ui.latestControls}>
          <span className={ui.pageCount}>
            {pageCount ? page + 1 : 0} <span className={ui.pageCountDivider}>/</span> {pageCount}
          </span>
          <button
            className={ui.pageButton}
            type="button"
            aria-label="Previous latest news"
            disabled={pageCount < 2}
            onClick={() => onPageChange((page - 1 + pageCount) % pageCount)}
          >
            ‹
          </button>
          <button
            className={`${ui.pageButton} ${ui.nextPageButton}`}
            type="button"
            aria-label="Next latest news"
            disabled={pageCount < 2}
            onClick={() => onPageChange((page + 1) % pageCount)}
          >
            ›
          </button>
        </div>
      </div>
      {visibleArticles.length ? (
        <div className={ui.latestGrid} key={page}>
          {visibleArticles.map((article) => (
            <article className={ui.latestCard} key={article.id}>
              <ArticleImage
                article={article}
                variant="latest"
                loading="eager"
                fallback="tech-chip"
              />
              <a
                className={ui.latestCopy}
                href={article.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Read ${article.title} from ${article.source.name}`}
              >
                <span className={ui.latestCategory}>
                  {article.category ? getCategoryLabel(article.category) : 'Technology'}
                </span>
                <h3 className={ui.latestCardTitle}>{article.title}</h3>
                <ArticleMeta article={article} className={ui.latestMeta} />
              </a>
            </article>
          ))}
        </div>
      ) : (
        <p className={ui.latestEmpty}>No additional stories in this edition.</p>
      )}
    </section>
  )
}

export function NewsDashboard() {
  const [category, setCategory] = useState<string>()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('')
  const [clock, setClock] = useState(() => new Date())
  const [latestPage, setLatestPage] = useState(0)
  const [categories, setCategories] = useState<string[]>([])
  const [knownSources, setKnownSources] = useState<string[]>([])
  const categoryNavRef = useRef<HTMLDivElement>(null)
  const filters = useMemo<NewsFilters>(
    () => ({
      ...(category ? { category } : {}),
      ...(source ? { source } : {}),
      ...(search ? { search } : {}),
    }),
    [category, search, source],
  )
  const {
    articles,
    activeIndex,
    isPending,
    isError,
    error,
    isFetching,
    refetch,
    lastUpdated,
  } = useNewsDashboard(filters)

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    if (category || source || search) return
    setCategories(
      [...new Set(
        articles
          .map(({ category: articleCategory }) => articleCategory)
          .filter((value): value is string => Boolean(value) && value !== 'General'),
      )].sort((left, right) => left.localeCompare(right)),
    )
  }, [articles, category, search, source])

  useEffect(() => {
    const sourceNames = articles.map(({ source: articleSource }) => articleSource.name)
    setKnownSources((current) => [
      ...new Set([...current, ...sourceNames]),
    ].sort((left, right) => left.localeCompare(right)))
  }, [articles])

  useEffect(() => {
    setLatestPage(0)
  }, [category, search, source])

  const featuredArticle = articles[activeIndex]
  const trendingArticles = useMemo(() => {
    const seenArticleKeys = new Set(
      featuredArticle ? getArticleKeys(featuredArticle) : [],
    )
    const uniqueTrendingArticles: NewsArticle[] = []

    for (const article of articles) {
      const articleKeys = getArticleKeys(article)
      if (articleKeys.some((key) => seenArticleKeys.has(key))) continue

      uniqueTrendingArticles.push(article)
      articleKeys.forEach((key) => seenArticleKeys.add(key))
      if (uniqueTrendingArticles.length === 3) break
    }

    return uniqueTrendingArticles
  }, [articles, featuredArticle])
  const excludedLatestArticleKeys = useMemo(() => {
    const excludedArticles = featuredArticle
      ? [featuredArticle, ...trendingArticles]
      : trendingArticles

    return new Set(excludedArticles.flatMap(getArticleKeys))
  }, [featuredArticle, trendingArticles])
  const latestArticles = useMemo(() => {
    const seenArticleKeys = new Set(excludedLatestArticleKeys)

    return articles.filter((article) => {
      const articleKeys = getArticleKeys(article)
      if (articleKeys.some((key) => seenArticleKeys.has(key))) return false

      articleKeys.forEach((key) => seenArticleKeys.add(key))
      return true
    })
  }, [articles, excludedLatestArticleKeys])
  const pageCount = Math.ceil(latestArticles.length / LATEST_PAGE_SIZE)
  const isPageVisible = () =>
    typeof document === 'undefined' || document.visibilityState === 'visible'

  useEffect(() => {
    setLatestPage((page) => Math.min(page, Math.max(0, pageCount - 1)))
  }, [pageCount])

  useEffect(() => {
    if (latestArticles.length <= LATEST_PAGE_SIZE) return

    const timer = window.setInterval(() => {
      if (isPageVisible()) {
        setLatestPage((page) => (page + 1) % pageCount)
      }
    }, LATEST_ROTATION_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [latestArticles.length, pageCount])

  const dateLabel = clock.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const timeLabel = clock.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <main className={`bg-[#030712] [background-image:radial-gradient(ellipse_at_48%_-14%,rgba(0,106,255,0.18),transparent_38%),radial-gradient(ellipse_at_92%_52%,rgba(90,36,185,0.12),transparent_26%)] text-[#f7fbff] [font-family:Inter,"Segoe_UI",Arial,sans-serif] [font-size:16px] [font-synthesis:none] [font-variant-numeric:tabular-nums] [font-optical-sizing:auto] [text-rendering:optimizeLegibility] [-webkit-font-smoothing:antialiased] [-moz-osx-font-smoothing:grayscale] ${ui.dashboard}`}>
      <header className={ui.masthead}>
        <a className={ui.brand} href="/" aria-label="TechFeed by Star Knowledge home">
          <img
            className={ui.companyLogo}
            src="/star-knowledge-logo.png"
            alt="Star Knowledge"
          />
          <span className={ui.brandDivider} />
          <span className={ui.brandName}>Tech<span className={ui.brandAccent}>Feed</span></span>
        </a>
        <div className={ui.headerFilters}>
          <label className={ui.searchControl}>
            <span className={ui.searchGlyph} aria-hidden="true">⌕</span>
            <input
              className={ui.searchInput}
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.currentTarget.value)}
              placeholder="Search technology news"
              aria-label="Search news"
            />
            {searchInput ? (
              <button
                className={ui.clearSearch}
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
              >
                ×
              </button>
            ) : null}
          </label>
          <label className={ui.sourceControl}>
            <span className="sr-only">Filter by source</span>
            <select
              className={ui.sourceSelect}
              value={source}
              onChange={(event) => setSource(event.currentTarget.value)}
              aria-label="Filter by news source"
            >
              <option value="">All sources</option>
              {knownSources.map((sourceName) => (
                <option key={sourceName} value={sourceName}>{sourceName}</option>
              ))}
            </select>
          </label>
        </div>
        <div className={ui.liveClock}>
          <span className={`${ui.liveBadge} ${isError ? ui.liveBadgeError : ''}`}>
            <span className={ui.liveDot} />
            {isError ? 'FEED ISSUE' : 'LIVE NEWS'}
          </span>
          <span className={`${ui.clockDivider} ${ui.firstClockDivider}`} />
          <span className={ui.dateLabel}>{dateLabel}</span>
          <span className={ui.clockDivider} />
          <time className={ui.timeLabel}>{timeLabel}</time>
        </div>
      </header>

      <nav className={ui.categoryStrip} aria-label="Technology news categories">
        <button
          className={ui.categoryScroll}
          type="button"
          aria-label="Scroll categories left"
          onClick={() => categoryNavRef.current?.scrollBy({ left: -560, behavior: 'smooth' })}
        >
          ‹
        </button>
        <div
          className={ui.categoryNav}
          ref={categoryNavRef}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
            const currentIndex = buttons.findIndex(
              (button) => button === event.currentTarget.ownerDocument.activeElement,
            )
            const nextIndex = currentIndex + (event.key === 'ArrowRight' ? 1 : -1)
            if (currentIndex >= 0 && buttons[nextIndex]) {
              event.preventDefault()
              buttons[nextIndex].focus()
            }
          }}
        >
          <button
            className={`${ui.categoryButton} ${!category ? ui.categorySelected : ''}`}
            type="button"
            aria-pressed={!category}
            onClick={() => setCategory(undefined)}
          >
            <span aria-hidden="true">▦</span> All News
          </button>
          {categories.map((value) => (
            <button
              className={`${ui.categoryButton} ${category === value ? ui.categorySelected : ''}`}
              type="button"
              key={value}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              <span aria-hidden="true">✧</span> {getCategoryLabel(value)}
            </button>
          ))}
        </div>
        <button
          className={ui.categoryScroll}
          type="button"
          aria-label="Scroll categories right"
          onClick={() => categoryNavRef.current?.scrollBy({ left: 560, behavior: 'smooth' })}
        >
          ›
        </button>
        <button
          className={ui.refreshButton}
          type="button"
          onClick={() => { void refetch() }}
          disabled={isFetching}
          aria-label="Refresh news"
        >
          <span className={`${ui.refreshGlyph} ${isFetching ? ui.refreshSpinning : ''}`} aria-hidden="true">↻</span>
        </button>
      </nav>

      {isError ? (
        <div className={ui.feedAlert} role="alert">
          <span>
            News feed unavailable: {error instanceof Error ? error.message : 'check the API connection.'}
          </span>
          <button className={ui.alertButton} type="button" onClick={() => { void refetch() }}>Retry</button>
        </div>
      ) : null}

      {isPending ? (
        <div className={ui.dashboardLoading} aria-busy="true" aria-label="Loading news">
          <div className={`${ui.loadingBlock} ${ui.loadingFeature} max-[680px]:col-start-1 max-[680px]:row-auto`} />
          <div className={`${ui.loadingBlock} ${ui.loadingSecondary} max-[680px]:col-start-1 max-[680px]:row-auto`} />
          <div className={`${ui.loadingBlock} ${ui.loadingLatest} max-[680px]:col-start-1 max-[680px]:row-auto`} />
        </div>
      ) : featuredArticle ? (
        <>
          <section className={ui.featureLayout} aria-label="Featured and trending news">
            <FeatureStory key={featuredArticle.id} article={featuredArticle} />
            <TrendingPanel articles={trendingArticles} />
          </section>
          <LatestNews
            articles={latestArticles}
            page={latestPage}
            pageCount={pageCount}
            onPageChange={setLatestPage}
          />
        </>
      ) : !isError ? (
        <section className={ui.emptyFeed}>
          <span className={ui.emptySignal} aria-hidden="true">⌁</span>
          <h1 className={ui.emptyTitle}>
            {search || source
              ? 'No matching news found'
              : category
                ? 'No news in this category'
                : 'No news available right now'}
          </h1>
          <p className={ui.emptyDescription}>
            {search || source
              ? 'Try adjusting your search or source filter.'
              : 'New stories will appear here when the feed updates.'}
          </p>
          {category ? (
            <button className={ui.alertButton} type="button" onClick={() => setCategory(undefined)}>View all news</button>
          ) : null}
        </section>
      ) : null}

      <footer className={ui.footer}>
        <span>{isFetching ? 'Updating feed…' : 'TechFeed · Live technology briefing'}</span>
        <span>
          {lastUpdated
            ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
            : 'Waiting for first update'}
        </span>
      </footer>
    </main>
  )
}
