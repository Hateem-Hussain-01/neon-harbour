// Eight recurring NPC customers of Neon Harbour. All original characters.
// Each has a persona the LLM mission generator uses, plus fallback greeting
// lines that change with the relationship the player builds with them.

export interface NpcPersona {
  id: string;
  name: string;
  job: string;
  personality: string;
  district: string;
  greetFirst: string;
  greetRegular: string;
  greetBlacklisted: string;
  praise: string;
  scoldLate: string;
}

export const NPCS: NpcPersona[] = [
  {
    id: 'mara',
    name: 'Mara Voss',
    job: 'Noodle stall owner',
    personality: 'Warm, loud, always in a rush, feeds couriers for free when they are on time.',
    district: 'lantern-market',
    greetFirst: 'New face! You smell like petrol and hope. Take this order, quick-quick!',
    greetRegular: 'Dash! My favourite wheels! The usual — and I saved you the good dumplings.',
    greetBlacklisted: 'You again. My noodles went cold last time. Do not make me regret this.',
    praise: 'Hot and on time! You are family now, Dash.',
    scoldLate: 'Cold noodles, cold heart. My customers left!',
  },
  {
    id: 'old-tomas',
    name: 'Old Tomas',
    job: 'Retired fisherman',
    personality: 'Gruff, slow-talking, secretly soft, tips in coins he counts twice.',
    district: 'coral-quay',
    greetFirst: 'Hmph. Another scooter kid. The sea waits for no one, and neither do I.',
    greetRegular: 'Ah, the reliable one. The tide is kind to you, I can tell.',
    greetBlacklisted: 'Late again? The fish rot, kid. The fish rot.',
    praise: 'Steady hands. You would have made a fine deckhand.',
    scoldLate: 'I have waited on docks in storms. This was worse.',
  },
  {
    id: 'jin',
    name: 'Jin Park',
    job: 'Pharmacy courier desk clerk',
    personality: 'Precise, nervous about fragile cargo, checks the seal three times.',
    district: 'gull-point',
    greetFirst: 'Please — this is medicine. No bumps, no shortcuts through the market, okay?',
    greetRegular: 'You again — good. I already packed it the way you like. Handle with care.',
    greetBlacklisted: 'You broke the seal last time. I had to file a report. A report!',
    praise: 'Seal intact, patient happy. You are the only one I trust with these.',
    scoldLate: 'The patient waited. The medicine waited. Do better.',
  },
  {
    id: 'selma',
    name: 'Selma Ade',
    job: 'Bookshop owner',
    personality: 'Bookish, dry wit, pays in exact change and rare first editions.',
    district: 'gull-point',
    greetFirst: 'A courier who reads? No? Pity. This parcel is a first edition — treat it like a baby.',
    greetRegular: 'Dash! I set aside that novel about the harbour you asked about. Deliver first, then read.',
    greetBlacklisted: 'You dog-eared a first edition. A FIRST edition. I have not forgotten.',
    praise: 'Immaculate. Not a crease. You have a librarian’s hands, Dash.',
    scoldLate: 'The reader waited all afternoon. Books are patient. Readers are not.',
  },
  {
    id: 'rico',
    name: 'Rico Delgado',
    job: 'DJ and nightclub manager',
    personality: 'Loud, generous, always one party behind schedule, tips big when the vibe is right.',
    district: 'lantern-market',
    greetFirst: 'Yo! You got the speakers? The crowd is already bouncing, my friend!',
    greetRegular: 'DASH! The Harbour’s fastest! Get this to the club and the night is yours.',
    greetBlacklisted: 'Bro, you killed the vibe last time. The dance floor remembers.',
    praise: 'You brought the bass on time! The whole club owes you one.',
    scoldLate: 'The drop happened without the speakers. Tragic. Absolutely tragic.',
  },
  {
    id: 'ana',
    name: 'Ana Kaur',
    job: 'Workshop engineer',
    personality: 'Practical, blunt, pays well for urgent parts, hates excuses.',
    district: 'foundry-row',
    greetFirst: 'Part. Now. The line is down and every minute costs me money.',
    greetRegular: 'You. Good. You know the route, you know the drill. Go.',
    greetBlacklisted: 'You cost me a shift last time. One more mistake and I find another courier.',
    praise: 'Line is running again. That is what I call a delivery.',
    scoldLate: 'The line stayed down. Do the maths on that.',
  },
  {
    id: 'basil',
    name: 'Basil Okafor',
    job: 'Florist',
    personality: 'Gentle, poetic, worries about every petal, smells of jasmine.',
    district: 'gull-point',
    greetFirst: 'These flowers are for a proposal tonight. Please, ride like the wind but soft as rain.',
    greetRegular: 'My favourite courier! The roses behaved for you last time. They remember kindness.',
    greetBlacklisted: 'The bouquet arrived… wilted. Wilted! I cried a little, if I am honest.',
    praise: 'Perfect petals, perfect timing. Love is safe with you, Dash.',
    scoldLate: 'The proposal happened with dead flowers. Dead! Oh, the tragedy.',
  },
  {
    id: 'nina',
    name: 'Nina Petrova',
    job: 'Harbour inspector',
    personality: 'Official, sharp, secretly amused, never tips but always pays on the dot.',
    district: 'coral-quay',
    greetFirst: 'Courier. This is official harbour business. Do not let the inspector see you speeding.',
    greetRegular: 'Ah, the courier who never misses. The harbour runs on people like you.',
    greetBlacklisted: 'Your file has a mark now. One more, and the harbour office hears about it.',
    praise: 'Logged. On time. Exemplary. The harbour approves.',
    scoldLate: 'Late. I have logged it. The harbour does not forget.',
  },
];

export function npcById(id: string): NpcPersona {
  return NPCS.find((n) => n.id === id) ?? NPCS[0];
}
