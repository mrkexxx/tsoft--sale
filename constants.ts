import type { PackageOption } from './types';

export const PACKAGES: PackageOption[] = [
  {
    id: 1,
    name: 'Gói 1 Tháng',
    price: 400000,
    description: 'Lý tưởng để dùng thử hoặc cho các dự án ngắn hạn.',
  },
  {
    id: 2,
    name: 'Gói 3 Tháng',
    price: 400000,
    description: 'Ưu đãi đặc biệt! Chi phí hiệu quả cho dự án vừa.',
  },
  {
    id: 3,
    name: 'Gói 6 Tháng',
    price: 1200000,
    description: 'Giải pháp toàn diện cho các doanh nghiệp và dự án dài hạn.',
  },
];

export const AGENTS: string[] = ['Thuỷ Tiên', 'Ngọc Thao', 'Lã Hoà'];

export const DISCOUNT_RATE = 0.25; // 25% discount for agents
