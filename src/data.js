export const DEFAULT_SERVICES = [
  { id: 'plumbing', name: 'Plumbing', category: 'Plumbing', icon: 'wrench', price: 500, description: 'Leaking taps, blocked drains, geyser and pipe repairs.' },
  { id: 'electrical', name: 'Electrical', category: 'Electrical', icon: 'zap', price: 500, description: 'Wiring faults, switches, fans, lights and breaker issues.' },
  { id: 'ac-service', name: 'AC Service', category: 'AC', icon: 'snow', price: 1000, description: 'AC cleaning, gas refill, repair and installation.' },
  { id: 'cleaning', name: 'Home Cleaning', category: 'Cleaning', icon: 'sparkles', price: 800, description: 'Deep cleaning for flats, kitchens, bathrooms and sofas.' },
];
export const CATEGORIES = ['All', 'Plumbing', 'Electrical', 'AC', 'Cleaning'];
export const AREAS = ['DHA', 'Clifton', 'Gulshan-e-Iqbal', 'Gulistan-e-Johar', 'North Nazimabad', 'Nazimabad', 'PECHS', 'Bahadurabad', 'Saddar', 'Korangi', 'Malir', 'Federal B Area', 'Scheme 33', 'Other'];
export const SLOTS = ['9:00 – 11:00 AM', '11:00 AM – 1:00 PM', '2:00 – 4:00 PM', '4:00 – 6:00 PM', '6:00 – 8:00 PM'];
export const STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
export const isValidPhone = (p) => /^(\+92|92|0)?3\d{9}$/.test(p.replace(/[\s-]/g, ''));
export const today = () => new Date().toISOString().slice(0, 10);
