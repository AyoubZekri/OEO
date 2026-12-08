// Arabic labels of member types and player positions, shared by the phone pages

// The posts to choose: «لاعب», then the staff's four from the most to the least important (the dropdowns' order).
// «coach» is the technical staff's key, so matches, contracts and reports keep it
export const POSTS: Record<string, string> = {
  player: 'لاعب',
  supervisor: 'مشرف',
  admin: 'إداري',
  coach: 'طاقم فني',
  equipment_manager: 'مسؤول العتاد',
};

/** Every post's name (the same five) */
export const TYPE_LABELS: Record<string, string> = POSTS;

/** A post's name (one unknown: as it is) */
export const postLabel = (type: string | null | undefined): string => (type ? TYPE_LABELS[type] || type : '');

export const POSITION_LABELS: Record<string, string> = {
  GK: 'حارس مرمى',
  CB: 'قلب دفاع',
  SW: 'ليبرو',
  RB: 'ظهير أيمن',
  LB: 'ظهير أيسر',
  RWB: 'ظهير جناح أيمن',
  LWB: 'ظهير جناح أيسر',
  CDM: 'وسط دفاعي',
  CM: 'وسط محوري',
  CAM: 'صانع ألعاب',
  RM: 'وسط أيمن',
  LM: 'وسط أيسر',
  RW: 'جناح أيمن',
  LW: 'جناح أيسر',
  SS: 'مهاجم ثانٍ',
  CF: 'قلب هجوم',
  ST: 'رأس حربة',
};
