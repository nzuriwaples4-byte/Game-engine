import type { SkillName, StatName } from './types';

export interface Country {
  name: string;
  cities: string[];
  f: string[];
  m: string[];
  surnames: string[];
  /** Skin palette indexes, repeated to weight them. */
  skins: number[];
  freeHealth: boolean;
  freeUniversity: boolean;
}

const w = (s: string) => s.split(' ');

export const COUNTRIES: Country[] = [
  { name: 'United States', cities: ['Chicago', 'Austin', 'Portland', 'Atlanta'], f: w('Ava Grace Naomi Harper Maya Ruth Stella Jasmine Claire June'), m: w('Ethan Marcus Caleb Owen Julian Theo Isaac Wesley Dean Hugo'), surnames: w('Carter Nguyen Brooks Ramirez Sullivan Hayes Coleman Kim Foster Whitaker'), skins: [0, 1, 2, 3, 4, 5], freeHealth: false, freeUniversity: false },
  { name: 'United Kingdom', cities: ['Leeds', 'Bristol', 'Glasgow', 'Cardiff'], f: w('Imogen Freya Poppy Aisha Beatrice Niamh Edith Zara Martha Elsie'), m: w('Alfie Rohan Callum Rhys Arthur Kwame Angus Toby Stanley Idris'), surnames: w('Ashworth Patel Hughes MacLeod Barker Okafor Pemberton Shaw Whitby Doyle'), skins: [0, 0, 1, 2, 4], freeHealth: true, freeUniversity: false },
  { name: 'Nigeria', cities: ['Lagos', 'Abuja', 'Ibadan', 'Enugu'], f: w('Amara Ngozi Folake Zainab Chioma Temi Halima Ifeoma Bisi Adaeze'), m: w('Chidi Tunde Emeka Musa Kunle Obinna Segun Ibrahim Femi Dayo'), surnames: w('Adeyemi Okonkwo Balogun Eze Abubakar Nwosu Afolabi Danjuma Obi Lawal'), skins: [4, 5, 5], freeHealth: false, freeUniversity: false },
  { name: 'India', cities: ['Pune', 'Kolkata', 'Bengaluru', 'Jaipur'], f: w('Ananya Priya Meera Kavya Diya Lakshmi Isha Nandini Rukmini Tara'), m: w('Arjun Vikram Rohan Dev Kabir Sanjay Aditya Nikhil Ravi Farhan'), surnames: w('Sharma Iyer Banerjee Reddy Khan Mehta Nair Kulkarni Singh Das'), skins: [2, 3, 3, 4], freeHealth: true, freeUniversity: false },
  { name: 'Brazil', cities: ['Recife', 'São Paulo', 'Salvador', 'Curitiba'], f: w('Beatriz Larissa Camila Helena Luana Marina Yara Rafaela Clara Bruna'), m: w('Thiago Rafael Caio Mateus Davi Bruno Luiz Heitor Otávio Renato'), surnames: w('Silva Moreira Cardoso Barros Ribeiro Teixeira Nogueira Campos Rocha Pinto'), skins: [1, 2, 3, 4], freeHealth: true, freeUniversity: true },
  { name: 'Japan', cities: ['Osaka', 'Sapporo', 'Kyoto', 'Fukuoka'], f: w('Yui Hana Sakura Aoi Mio Rin Haruka Emi Nanami Chiyo'), m: w('Haruto Ren Sota Kenji Daiki Yuto Takumi Hiroshi Kaito Akira'), surnames: w('Tanaka Sato Yamamoto Kobayashi Ito Nakamura Mori Fujita Ogawa Hayashi'), skins: [0, 1, 1], freeHealth: true, freeUniversity: false },
  { name: 'Mexico', cities: ['Oaxaca', 'Monterrey', 'Puebla', 'Mérida'], f: w('Valentina Ximena Lucía Renata Itzel Paola Carmen Abril Elena Frida'), m: w('Mateo Diego Emiliano Joaquín Andrés Santiago Rubén Tomás Iker Pablo'), surnames: w('Hernández Flores Vargas Castillo Rojas Medina Aguilar Ortega Luna Salazar'), skins: [1, 2, 3], freeHealth: true, freeUniversity: true },
  { name: 'Germany', cities: ['Leipzig', 'Hamburg', 'Bremen', 'Cologne'], f: w('Lena Greta Marlene Elif Frieda Johanna Mila Klara Leyla Romy'), m: w('Jonas Emil Anton Can Moritz Felix Karl Matthis Lukas Oskar'), surnames: w('Becker Yilmaz Vogel Hartmann Krause Lindner Brandt Keller Winter Schuster'), skins: [0, 0, 1, 2], freeHealth: true, freeUniversity: true },
];

export const countryOf = (name: string) => COUNTRIES.find((c) => c.name === name) ?? COUNTRIES[0];

export const COURSES = ['Biology', 'Computer science', 'Engineering', 'Business', 'Law and politics', 'Literature', 'Psychology', 'Fine art'];

export interface GradCourse {
  name: string;
  years: number;
  from: string[] | null;
}

export const GRAD_COURSES: GradCourse[] = [
  { name: 'Medicine', years: 4, from: ['Biology', 'Psychology'] },
  { name: 'Law', years: 3, from: ['Law and politics', 'Literature', 'Business'] },
  { name: 'Research doctorate', years: 4, from: null },
];

export interface Career {
  id: string;
  /** Titles from entry level up. */
  ranks: string[];
  /** Starting salary; each rank multiplies it by `step`. */
  pay: number;
  step: number;
  education: 0 | 1 | 2 | 3;
  courses?: string[];
  minAge?: number;
  maxAge?: number;
  partTime?: boolean;
  stat?: [StatName, number];
  skill?: [SkillName, number];
  /** Fame gained per year per rank. */
  fame?: number;
  employers: string[];
}

export const CAREERS: Career[] = [
  { id: 'paper', ranks: ['Newspaper carrier'], pay: 3200, step: 1, education: 0, minAge: 13, maxAge: 20, partTime: true, employers: ['The Daily Lantern', 'The Weekly Echo'] },
  { id: 'barista', ranks: ['Part-time barista'], pay: 7800, step: 1, education: 0, minAge: 15, partTime: true, employers: ['Second Cup Down', 'Bean Counters', 'Grounds for Concern'] },
  { id: 'tutor', ranks: ['Part-time tutor'], pay: 9600, step: 1, education: 0, minAge: 16, partTime: true, stat: ['smarts', 65], employers: ['Bright Sparks Tutoring', 'Extra Credit'] },
  { id: 'retail', ranks: ['Shop assistant', 'Supervisor', 'Store manager', 'Regional manager'], pay: 25000, step: 1.42, education: 0, employers: ['Odds & Trends', 'Bulk Barn', 'Sock Universe'] },
  { id: 'cook', ranks: ['Kitchen porter', 'Line cook', 'Sous-chef', 'Head chef'], pay: 24000, step: 1.5, education: 0, employers: ['The Salty Spoon', 'Chez Nous Aussi', 'Noodle Theory'] },
  { id: 'builder', ranks: ['Labourer', 'Skilled builder', 'Site foreman', 'Contractor'], pay: 29000, step: 1.42, education: 0, stat: ['health', 50], employers: ['Upright Homes', 'Level Best Construction'] },
  { id: 'driver', ranks: ['Bus driver', 'Senior driver', 'Depot manager'], pay: 32000, step: 1.3, education: 0, employers: ['City Transit', 'Crosstown Coaches'] },
  { id: 'office', ranks: ['Office junior', 'Administrator', 'Office manager', 'Operations director'], pay: 30000, step: 1.5, education: 1, employers: ['Middling & Sons', 'Paperweight Ltd', 'Synergy Partners'] },
  { id: 'police', ranks: ['Police cadet', 'Officer', 'Detective', 'Captain'], pay: 38000, step: 1.35, education: 1, stat: ['health', 60], employers: ['City Police'] },
  { id: 'fire', ranks: ['Firefighter', 'Lieutenant', 'Fire chief'], pay: 41000, step: 1.42, education: 1, stat: ['health', 70], employers: ['Station 9', 'Harbour Fire Brigade'] },
  { id: 'electric', ranks: ['Apprentice electrician', 'Electrician', 'Master electrician'], pay: 31000, step: 1.6, education: 1, stat: ['smarts', 40], employers: ['Bright Ideas Electrical', 'Watt Now'] },
  { id: 'estate', ranks: ['Estate agent', 'Senior agent', 'Branch partner'], pay: 34000, step: 1.75, education: 1, stat: ['looks', 50], employers: ['Cosy & Compact', 'Prime Doors'] },
  { id: 'nurse', ranks: ['Nurse', 'Senior nurse', 'Ward manager'], pay: 47000, step: 1.32, education: 2, courses: ['Biology', 'Psychology'], employers: ['St. Brigid Hospital', 'Riverside Clinic'] },
  { id: 'teacher', ranks: ['Teacher', 'Head of department', 'Head teacher'], pay: 43000, step: 1.36, education: 2, employers: ['Elm Road School', 'Northgate Academy'] },
  { id: 'coder', ranks: ['Junior developer', 'Developer', 'Senior developer', 'Engineering director'], pay: 62000, step: 1.42, education: 2, courses: ['Computer science', 'Engineering'], stat: ['smarts', 60], employers: ['Cloudish', 'Nullpointer Labs', 'Kiln Games'] },
  { id: 'engineer', ranks: ['Graduate engineer', 'Engineer', 'Chief engineer'], pay: 58000, step: 1.45, education: 2, courses: ['Engineering'], employers: ['Span Bridges', 'Aerofoil Works'] },
  { id: 'finance', ranks: ['Analyst', 'Associate', 'Vice president', 'Managing director'], pay: 68000, step: 1.75, education: 2, courses: ['Business', 'Computer science', 'Engineering'], stat: ['smarts', 65], employers: ['Grift, Loft & Co', 'Compound Capital'] },
  { id: 'journalist', ranks: ['Junior reporter', 'Reporter', 'Editor', 'Editor-in-chief'], pay: 33000, step: 1.5, education: 2, courses: ['Literature', 'Law and politics'], fame: 0.4, employers: ['The Daily Lantern', 'Channel 6 News'] },
  { id: 'designer', ranks: ['Junior designer', 'Designer', 'Art director', 'Creative director'], pay: 38000, step: 1.5, education: 2, courses: ['Fine art', 'Computer science'], employers: ['Studio Kerning', 'Big Logo Agency'] },
  { id: 'politics', ranks: ['Councillor', 'Mayor', 'Member of parliament', 'Head of government'], pay: 46000, step: 1.55, education: 2, courses: ['Law and politics', 'Business'], minAge: 25, stat: ['happy', 40], fame: 2.5, employers: ['The Sensible Party', 'The Other Party'] },
  { id: 'therapist', ranks: ['Counsellor', 'Psychologist', 'Clinical director'], pay: 50000, step: 1.42, education: 2, courses: ['Psychology'], employers: ['The Listening Room', 'Riverside Clinic'] },
  { id: 'doctor', ranks: ['Junior doctor', 'Doctor', 'Consultant', 'Chief of surgery'], pay: 78000, step: 1.6, education: 3, courses: ['Medicine'], employers: ['St. Brigid Hospital', 'City General'] },
  { id: 'lawyer', ranks: ['Associate lawyer', 'Lawyer', 'Partner', 'Judge'], pay: 76000, step: 1.6, education: 3, courses: ['Law'], employers: ['Hedge, Fudge & Quibble', 'Public Defenders'] },
  { id: 'scientist', ranks: ['Postdoc', 'Lecturer', 'Professor', 'Nobel laureate'], pay: 54000, step: 1.45, education: 3, courses: ['Research doctorate'], stat: ['smarts', 75], fame: 0.5, employers: ['Institute of Small Things', 'Old University'] },
  { id: 'musician', ranks: ['Pub musician', 'Touring musician', 'Recording artist', 'Music legend'], pay: 17000, step: 3.6, education: 0, skill: ['music', 55], fame: 3, employers: ['Tinny Records', 'Self-employed'] },
  { id: 'actor', ranks: ['Background extra', 'Supporting actor', 'Lead actor', 'Film star'], pay: 16000, step: 3.8, education: 0, stat: ['looks', 55], skill: ['acting', 45], fame: 3, employers: ['Backlot Pictures', 'The Rep Theatre'] },
  { id: 'athlete', ranks: ['Reserve player', 'Squad player', 'First-team star', 'National captain'], pay: 36000, step: 3.2, education: 0, maxAge: 32, stat: ['health', 78], skill: ['sport', 60], fame: 3, employers: ['Rovers FC', 'City Athletic'] },
  { id: 'basketball', ranks: ['Bench player', 'Rotation player', 'Starter', 'All-Star', 'Franchise legend'], pay: 95000, step: 2.6, education: 0, maxAge: 33, stat: ['health', 65], skill: ['basketball', 60], fame: 2.4, employers: ['Harbour City Herons', 'Midtown Meteors', 'Lakeside Lanterns', 'Desert Foxes'] },
  { id: 'author', ranks: ['Unpublished author', 'Published author', 'Bestselling author', 'Literary giant'], pay: 13000, step: 3.2, education: 0, stat: ['smarts', 60], skill: ['writing', 50], fame: 1.6, employers: ['Dog-Ear Press', 'Self-employed'] },
];

export const careerOf = (id: string) => CAREERS.find((c) => c.id === id)!;

/** Ranks in the family, and what each takes home in a year. */
export const CREW: [string, number][] = [['Errand runner', 3000], ['Soldier', 14000], ['Captain', 60000], ['Underboss', 190000], ['Boss', 650000]];

export interface IllnessDef {
  id: string;
  name: string;
  minAge: number;
  weight: number;
  /** Health lost per year. */
  toll: number;
  /** Chance a doctor's visit cures it. */
  cure: number;
  cost: number;
}

export const ILLNESSES: IllnessDef[] = [
  { id: 'flu', name: 'a stubborn flu', minAge: 1, weight: 8, toll: 4, cure: 0.95, cost: 200 },
  { id: 'asthma', name: 'asthma', minAge: 3, weight: 2, toll: 2, cure: 0.3, cost: 700 },
  { id: 'back', name: 'chronic back pain', minAge: 28, weight: 5, toll: 3, cure: 0.5, cost: 1500 },
  { id: 'depression', name: 'depression', minAge: 14, weight: 4, toll: 3, cure: 0.55, cost: 1800 },
  { id: 'pressure', name: 'high blood pressure', minAge: 38, weight: 6, toll: 4, cure: 0.6, cost: 900 },
  { id: 'diabetes', name: 'type 2 diabetes', minAge: 40, weight: 4, toll: 5, cure: 0.25, cost: 2600 },
  { id: 'heart', name: 'heart disease', minAge: 50, weight: 4, toll: 9, cure: 0.4, cost: 14000 },
  { id: 'cancer', name: 'cancer', minAge: 35, weight: 2, toll: 14, cure: 0.5, cost: 28000 },
];

export const illnessOf = (id: string) => ILLNESSES.find((i) => i.id === id)!;

export const HOMES: [string, number][] = [
  ['Studio flat', 90000], ['Narrowboat', 75000], ['Two-bed terrace', 190000], ['Garden bungalow', 260000],
  ['City apartment', 340000], ['Family house', 420000], ['Converted barn', 610000], ['Penthouse', 1500000], ['Country manor', 3800000],
];

export const CARS: [string, number][] = [
  ['Rusty hatchback', 2400], ['Second-hand estate', 7500], ['Electric runabout', 24000], ['Family SUV', 38000],
  ['Vintage convertible', 62000], ['Sports coupé', 98000], ['Absurd supercar', 420000],
];

export const RIBBONS: Record<string, string> = {
  'Long gone': 'Live to 100',
  'Family tree': 'Raise four or more children',
  'House of plenty': 'Leave behind ten million',
  'Hall of fame': 'Win three basketball championships',
  'The boss': 'Run the family',
  'Cold blood': 'Be convicted of murder',
  'Perfect crime': 'Commit murder and never be convicted',
  'Household name': 'Die famous',
  'Top of the ladder': 'Reach the highest rank of a full career',
  'Old lag': 'Spend your last days in prison',
  'Light fingers': 'Commit five crimes',
  'Never settled': 'Live in three or more countries',
  'Ever after': 'Share a marriage of 40 years',
  'Lifelong student': 'Finish a graduate degree',
  'Comfortable': 'Leave behind a million',
  'In the red': 'Die owing money',
  'Animal person': 'Look after three pets',
  'Never clocked in': 'Reach 60 without a day of work',
  'Beloved': 'Be close to five people at the end',
  'Contented': 'Die happy',
  'Gone too soon': 'Die before 40',
  'A quiet life': 'Live, love, and leave no fuss',
};
