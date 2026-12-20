// Catalogue: licensed photos/videos/music come from data/catalog.json (built by site_assets/build_site_data.py)
export const CATS = [
  ['cars', 'Cars'], ['cities', 'Cities'], ['nature', 'Nature'], ['space', 'Space'], ['architecture', 'Architecture'], ['ocean', 'Ocean'],
  ['luxury', 'Luxury'], ['minimalism', 'Minimalism'], ['travel', 'Travel'], ['sport', 'Sport'], ['technology', 'Technology'],
];
// Signature themes: photos (ids), optional video ids, track mood, settings schema
export const THEMES = [
  { id: 'money', name: 'Money Flow', line: 'A counter that never stops. A visual simulation, not money.', kick: 'Signature', photos: ['city_2', 'city_0', 'city_3'], videos: [], mood: 'Deep Bass',
    set: [['start', 'Start amount', 'num', 1284906], ['speed', 'Speed, per second', 'range', 120, 1, 2000], ['currency', 'Currency', 'select', 'USD', ['USD', 'EUR', 'UZS', 'GBP', 'AED']], ['digit', 'Digit colour', 'swatch', '#F4EEE5'], ['bg', 'Background', 'select', 'Photos', ['Photos', 'Video']]] },
  { id: 'drive', name: 'Midnight Drive', line: 'City lights, long exposure, a slow clock.', kick: 'Night', photos: ['cars_3', 'cars_1', 'cars_2', 'city2_2'], videos: [], mood: 'Cinema',
    set: [['clock', 'Clock', 'select', '24 h', ['24 h', '12 h', 'Off']], ['interval', 'Photo interval, s', 'range', 12, 5, 60], ['grain', 'Film grain', 'toggle', true]] },
  { id: 'ocean', name: 'Deep Ocean', line: 'Depth meter, slow water, Underwater sound.', kick: 'Calm', photos: ['ocean_0', 'ocean_2', 'ocean_1', 'nature_0'], videos: ['v_ocean'], mood: 'Cosmic Journey', lab: 'Underwater',
    set: [['dive', 'Dive speed, m/min', 'range', 12, 1, 120], ['bg', 'Background', 'select', 'Video', ['Video', 'Photos']], ['showDepth', 'Show depth', 'toggle', true]] },
  { id: 'cosmic', name: 'Cosmic Journey', line: 'Distance travelled at the speed of light.', kick: 'Space', photos: ['space_1', 'space_2', 'space2_1', 'space_0'], videos: ['v_horizon', 'v_mountains'], mood: 'Cosmic Journey',
    set: [['unit', 'Distance unit', 'select', 'km', ['km', 'light-seconds', 'AU']], ['bg', 'Background', 'select', 'Video', ['Video', 'Photos']]] },
  { id: 'time', name: 'Time Machine', line: 'A year dial turning around the clock.', kick: 'Time', photos: ['arch_1', 'arch_3', 'arch_2', 'arch_0'], videos: [], mood: 'Focus Room',
    set: [['seconds', 'Show seconds', 'toggle', true], ['dial', 'Dial', 'select', 'Year', ['Year', 'Day', 'Hour']]] },
  { id: 'sphere', name: 'Audio Sphere', line: 'A sphere that breathes with Sound Lab output.', kick: 'Sound', photos: ['space_0'], videos: ['v_storm'], mood: 'Audio Sphere',
    set: [['sens', 'Sensitivity', 'range', 60, 10, 100], ['rings', 'Rings', 'range', 5, 2, 9], ['bg', 'Background', 'select', 'Photos', ['Photos', 'Video', 'Black']]] },
  { id: 'office', name: 'Billionaire Office', line: 'New York, London, Dubai, Tokyo — one glance.', kick: 'World', photos: ['city_1', 'city_3', 'city2_3', 'tech_1'], videos: [], mood: 'Deep Bass',
    set: [['format', 'Time format', 'select', '24 h', ['24 h', '12 h']], ['interval', 'Photo interval, s', 'range', 20, 5, 60]] },
  { id: 'tokyo', name: 'Tokyo Nights', line: 'Shinjuku rain with Tokyo local time.', kick: 'Night', photos: ['city2_1', 'city2_2', 'city2_0'], videos: [], mood: 'Midnight Drive',
    set: [['clock', 'Tokyo clock', 'toggle', true], ['interval', 'Photo interval, s', 'range', 15, 5, 60]] },
  { id: 'focus', name: 'Focus Room', line: '50 minutes of quiet, then a break.', kick: 'Focus', photos: ['nature2_0', 'nature2_1', 'nature2_2'], videos: [], mood: 'Focus Room', lab: 'Night Mode',
    set: [['work', 'Focus, min', 'range', 50, 5, 90], ['break', 'Break, min', 'range', 10, 1, 30], ['sound', 'End-of-block chime', 'toggle', true]] },
  { id: 'surprise', name: 'Surprise Me', line: 'A new atmosphere every time.', kick: 'Random', photos: ['travel2_2', 'travel2_0', 'travel2_1', 'nature_2'], videos: ['v_coast'], mood: null,
    set: [['scope', 'Choose from', 'select', 'Everything', ['Everything', 'Favorites only']]] },
];
export const PRESETS = {
  'Original': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'Deep Bass': [6, 6, 3, 0, 0, 0, 0, 0, 0, 0], 'Underwater': [3, 3, 0, -3, -6, -9, -12, -12, -12, -12],
  'Cinema': [3, 3, 0, 0, -3, 0, 3, 3, 3, 0], 'Concert Hall': [0, 3, 3, 0, 0, 0, 3, 3, 3, 3], 'Night Mode': [-6, -3, 0, 0, 3, 3, 0, -3, -3, -6], 'Custom': null,
};
export const FREQS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const PROMOS = [
  { theme: 'tokyo', title: 'Tokyo Nights is here', line: 'Shinjuku rain with Tokyo local time.' },
  { theme: 'cosmic', title: 'Cosmic Journey', line: 'Real footage from the space station, in the background of your room.' },
  { theme: 'focus', title: 'Focus Room', line: '50 minutes of quiet with Night Mode sound.' },
];
