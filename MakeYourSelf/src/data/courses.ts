import catalogData from '../data/courses.json';
import type { CourseCategory, CourseItem, MakeYourSelfCatalog } from '../src/types';

export const MAKE_YOURSELF_CATALOG = catalogData as MakeYourSelfCatalog;

export function filterCourses(
  query: string,
  category: CourseCategory | 'Todas'
): CourseItem[] {
  const norm = query.trim().toLowerCase();
  return MAKE_YOURSELF_CATALOG.courses.filter((course) => {
    const matchCategory = category === 'Todas' || course.category === category;
    if (!matchCategory) return false;
    if (!norm) return true;
    return (
      course.title.toLowerCase().includes(norm) ||
      course.subtitle.toLowerCase().includes(norm) ||
      course.category.toLowerCase().includes(norm) ||
      course.modules.some((m) => m.toLowerCase().includes(norm))
    );
  });
}
