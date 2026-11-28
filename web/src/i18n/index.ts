import { useAppStore } from '../store/useAppStore';
import type { Locale } from '../types/world';

export type { Locale };

export function useL() {
  const locale = useAppStore((s) => s.locale);
  const isEn = locale === 'en';
  const L = <T,>(zh: T, en: T): T => (isEn ? en : zh);
  return { locale, isEn, L };
}

export const BIOME_NAMES: Record<Locale, string[]> = {
  zh: ['草原牧野', '耕地良田', '郁郁林海', '戈壁荒漠', '水乡湿地', '城镇都会', '雪峰冰川', '江河湖泊'],
  en: ['Grassland', 'Cropland', 'Forest', 'Arid / Desert', 'Wetland', 'Urban', 'Alpine / Ice', 'Water'],
};

export const RELIEF_NAMES: Record<Locale, string[]> = {
  zh: ['平原 / 盆地', '丘陵 / 台塬', '峻岭山地', '高寒雪峰'],
  en: ['Plains / Basin', 'Hills / Plateau', 'Mountains', 'Alpine Peaks'],
};
