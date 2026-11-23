import { Room, Amenity, GalleryItem, Testimonial } from './types';

// @ts-ignore
import SAFARI_LODGE_LOGO_IMG from './assets/images/IMG-20260606-WA0015.jpg';

const SAFARI_LODGE_LOGO = SAFARI_LODGE_LOGO_IMG;

export { SAFARI_LODGE_LOGO };

export const ROOMS: Room[] = [
  {
    id: 'double-room',
    name: 'Double Room',
    description: 'Suitable for 2 people. A cozy, peaceful, and comfortable room ideal for couples or solo travelers.',
    size: '35 m²',
    bedType: '1 Double Bed',
    capacity: 2,
    view: 'Lodge Gardens & Forest View',
    priceNpr: 12500,
    imageUrl: '',
    secondaryImageUrl: '',
    amenities: [
      'Air Conditioning',
      'Comfort'
    ],
    highlight: 'Suitable for 2 people'
  },
  {
    id: 'triple-room',
    name: 'Triple Room',
    description: 'Suitable for 3 people. A spacious and comfortable room designed for small groups or friends traveling together.',
    size: '45 m²',
    bedType: '1 Double Bed & 1 Single Bed',
    capacity: 3,
    view: 'Resort Courtyard & Garden View',
    priceNpr: 15500,
    imageUrl: '',
    secondaryImageUrl: '',
    amenities: [
      'Air Conditioning',
      'Comfort'
    ],
    highlight: 'Suitable for 3 people'
  },
  {
    id: 'family-room',
    name: 'Family Room',
    description: 'Suitable for 4–5 people. A generously sized and comfortable room thoughtfully arranged for families.',
    size: '55 m²',
    bedType: '2 Double Beds',
    capacity: 5,
    view: 'Lodge Gardens & Forest View',
    priceNpr: 18500,
    imageUrl: '',
    secondaryImageUrl: '',
    amenities: [
      'Air Conditioning',
      'Comfort'
    ],
    highlight: 'Suitable for 4–5 people'
  }
];

export const AMENITIES: Amenity[] = [
  {
    id: 'air-conditioning',
    name: 'Air Conditioning',
    category: 'Free',
    description: 'Quiet, climate-controlled cooling in all guest rooms for restful comfort in every season.',
    iconName: 'Custom'
  },
  {
    id: 'wifi',
    name: 'Complimentary Wi-Fi',
    category: 'Free',
    description: 'High-speed wireless internet across the lodge and guest suites.',
    iconName: 'Wifi'
  },
  {
    id: 'breakfast',
    name: 'Organic Breakfast',
    category: 'Free',
    description: 'Delicious hot breakfast buffet featuring local organic options.',
    iconName: 'Utensils'
  },
  {
    id: 'parking',
    name: 'Secure Parking',
    category: 'Free',
    description: 'Spacious gated parking area with 24-hour security.',
    iconName: 'Car'
  },
  {
    id: 'airport-transfer',
    name: 'Airport Transfer',
    category: 'Paid',
    description: 'Convenient taxi pickup and drop-off service to Bharatpur Airport arranged on request.',
    iconName: 'Plane'
  }
];

export const GALLERY_ITEMS: GalleryItem[] = [];

export const TESTIMONIALS: Testimonial[] = [
  {
    id: 't1',
    name: 'Abhishek Shrestha',
    origin: 'Kathmandu, Nepal',
    rating: 5,
    comment: 'An unforgettably luxurious wild experience. We sat on our private balcony of the Elephant Breeze Suite and saw deer coming down to the river. The staff treated us like royalty, and the security makes you feel safe even with the wild outside.',
    date: 'May 2026'
  },
  {
    id: 't2',
    name: 'Clara Jenkins',
    origin: 'Munich, Germany',
    rating: 5,
    comment: 'Outstanding! The aesthetic with deep teals and teak wood is visually breathtaking. The bedroom comfort is unmatched, and having a paid direct airport transfer arranged so flawlessly was perfect. High-speed Wi-Fi was incredibly reliable!',
    date: 'January 2026'
  },
  {
    id: 't3',
    name: 'Rohan Deshmukh',
    origin: 'Mumbai, India',
    rating: 5,
    comment: 'Safari Wildlife Lodge & Camp is the ultimate blend of high-end security and rustic wilderness. The bedding felt fantastic; and after a long safari, coming back to premium air-conditioning and peaceful surroundings was wonderful.',
    date: 'April 2026'
  }
];
