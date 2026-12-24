import type { CharId, Mission, SceneDef } from './types';

export const NAMES: Record<CharId, string> = {
  idris: 'Idris', sol: 'Sol', kech: 'Kech', pa: 'Pa Calloway', lunt: 'Perpetua Lunt', dray: 'Henrike Dray', roe: 'Ansel Roe', gantry: 'Gantry', choir: 'The Precentor', magpie: 'Magpie', breakwater: 'Breakwater', medic: 'Medic', citizen: 'Resident', narrator: '',
};
export const ACTS = ['First Light', 'Rising Water', 'The Breach', 'The City Turns', 'The Long Night'];
export const ACT_BLURB = ['A city below the sea, and the man who holds the line.', 'Somebody is teaching the gangs to work together.', 'The wall has been failing for fifteen years.', 'Nobody claps for a rescuer who was too late.', 'Every hand on the line.'];

export const MISSIONS: Mission[] = [
  { id: 'm1', act: 1, title: 'Night Shift', blurb: 'A tram is hanging by one cable over the Terraces.', start: 'loftRoof', hour: 6, weather: 'clear', xp: 300, rank: 30, steps: [
    { t: 'scene', id: 'open' },
    { t: 'rings', from: 'loftRoof', to: 'terraceStreet', n: 7, time: 120, text: 'Hold jump in the air to throw a line. Swing through the marks' },
    { t: 'rescue', at: 'terraceStreet', n: 3, text: 'Help the passengers off the stranded tram' },
    { t: 'fight', at: 'terraceStreet', waves: [['scrapper', 'scrapper'], ['scrapper', 'scrapper']], text: 'Drive the salvagers away from the wreck' },
    { t: 'clues', at: 'terraceStreet', found: ['The cable was cut, not worn', 'A bolt stamped with a Barrage serial number'], text: 'Find out why the cable failed' },
    { t: 'scene', id: 'tram' },
  ] },
  { id: 'm2', act: 1, title: 'Low Tide Noodles', blurb: 'Breakfast with Sol. You are already late.', start: 'noodleDoor', hour: 9, xp: 300, rank: 20, love: 3, steps: [
    { t: 'enter', room: 'noodles', text: 'Meet Sol at Low Tide Noodles' },
    { t: 'scene', id: 'noodles' },
    { t: 'leave', text: 'Get outside' },
    { t: 'fight', at: 'market', waves: [['scrapper', 'scrapper', 'slinger'], ['scrapper', 'hauler']], text: 'Stop the raid on Kite Market' },
    { t: 'chase', from: 'market', time: 75, text: 'Catch the getaway van' },
    { t: 'scene', id: 'market' },
  ] },
  { id: 'm3', act: 1, title: 'Cadet', blurb: 'A lifeboat cadet thinks she can beat you across town.', start: 'station', hour: 15, xp: 350, rank: 25, steps: [
    { t: 'scene', id: 'cadet' },
    { t: 'rings', from: 'station', to: 'bankRoof', n: 9, time: 85, rival: true, text: 'Beat Kech to the bank roof' },
    { t: 'scene', id: 'roof' },
    { t: 'rescue', at: 'highStreet', n: 4, time: 150, text: 'Get the drivers clear of the pile-up' },
    { t: 'hold', at: 'highStreet', n: 2, label: 'Splice the cable', text: 'Tie off the loose tram cables' },
  ] },
  { id: 'm4', act: 1, title: 'Hook and Chain', blurb: 'The stolen parts all end up in one harbour yard.', start: 'quay', hour: 22, weather: 'fog', xp: 500, rank: 45, steps: [
    { t: 'stealth', at: 'quay', n: 4, text: 'Take down the lookouts quietly' },
    { t: 'clues', at: 'quay', found: ['Crates of pressure valves', 'A ledger with five gang marks', 'A shipping order signed only "Barometer"'], text: 'Search the quay' },
    { t: 'boss', boss: 'gantry', at: 'yard', text: 'Bring down Gantry' },
    { t: 'scene', id: 'gantryEnd' },
  ] },

  { id: 'm5', act: 2, title: 'The Drowned Map', blurb: 'Sol has found a street that is not on any chart.', start: 'mapDoor', hour: 11, weather: 'cloud', xp: 400, rank: 20, love: 4, steps: [
    { t: 'enter', room: 'maproom', text: "Go to Sol's map room" },
    { t: 'scene', id: 'map' },
    { t: 'leave', text: 'Get outside' },
    { t: 'clues', at: 'boardwalk', found: ['A tide mark a hand higher than last year', 'Fresh concrete over an old sluice', "Ruth Calloway's initials, dated fifteen years ago"], text: 'Check the tide marks in Greywater' },
    { t: 'fight', at: 'boardwalk', waves: [['greycoat', 'greycoat'], ['greycoat', 'slinger', 'greycoat']], text: 'Deal with the Greycoats' },
    { t: 'scene', id: 'birthday' },
  ] },
  { id: 'm6', act: 2, title: 'Choir Practice', blurb: 'Every window on Opera Square has just broken at once.', start: 'opera', hour: 20, xp: 550, rank: 45, steps: [
    { t: 'rescue', at: 'opera', n: 4, time: 140, text: 'Get the opera crowd out of the square' },
    { t: 'fight', at: 'opera', waves: [['scrapper', 'spark', 'scrapper'], ['spark', 'hauler', 'slinger']], text: 'Break up the Choir' },
    { t: 'boss', boss: 'choir', at: 'opera', text: 'Silence the Precentor' },
    { t: 'scene', id: 'choirEnd' },
  ] },
  { id: 'm7', act: 2, title: 'Second Pair of Hands', blurb: 'Kech wants a real job. There is a real job.', start: 'watch', hour: 14, weather: 'rain', xp: 450, rank: 30, steps: [
    { t: 'scene', id: 'kechAsk' },
    { t: 'chase', from: 'watch', time: 80, text: 'Run down the stolen ambulance' },
    { t: 'fight', at: 'scholarStreet', ally: true, waves: [['scrapper', 'greycoat', 'slinger'], ['hauler', 'greycoat', 'spark']], text: 'Fight beside Kech' },
    { t: 'rescue', at: 'hospital', n: 3, text: 'Bring the patients in' },
    { t: 'scene', id: 'kechThanks' },
  ] },
  { id: 'm8', act: 2, title: 'The Voice on the Line', blurb: 'Magpie has the buyer\'s frequency. It sounds familiar.', start: 'nestRoof', hour: 18, weather: 'cloud', xp: 650, rank: 40, steps: [
    { t: 'rings', from: 'nestRoof', to: 'opera', n: 10, time: 95, text: 'Follow Magpie across the rooftops' },
    { t: 'boss', boss: 'magpie', at: 'opera', text: 'Pull Magpie out of the sky' },
    { t: 'scene', id: 'betrayal' },
  ] },

  { id: 'm9', act: 3, title: 'Dead Air', blurb: 'No harness signal. No voice in your ear. No sleep.', start: 'loftDoor', hour: 7, weather: 'rain', xp: 450, rank: 20, steps: [
    { t: 'enter', room: 'loft', text: 'Get home' },
    { t: 'scene', id: 'deadair' },
    { t: 'enter', room: 'pumps', text: 'Follow the frequency down to Pump Station Nine' },
    { t: 'fight', at: 'pumps', waves: [['greycoat', 'spark'], ['spark', 'spark', 'hauler']], text: 'Clear the pump hall' },
    { t: 'hold', at: 'pumps', n: 3, label: 'Open the valve', text: 'Restart the pumps by hand' },
    { t: 'scene', id: 'pumps' },
  ] },
  { id: 'm10', act: 3, title: 'Two Floods', blurb: 'Two calls. One of you.', start: 'bridge', hour: 16, weather: 'storm', xp: 600, rank: 50, steps: [
    { t: 'scene', id: 'twofloods' },
    { t: 'rescue', at: 'school', n: 5, time: 150, text: 'Get the pupils to the roof line' },
    { t: 'rescue', at: 'ferry', n: 5, time: 130, text: 'Pull the ferry passengers ashore' },
    { t: 'scene', id: 'afterflood' },
  ] },
  { id: 'm11', act: 3, title: 'What Henrike Paid For', blurb: 'Dray Cableworks paid for the wall. Ask her what it bought.', start: 'drayRoof', hour: 21, weather: 'rain', xp: 550, rank: 25, steps: [
    { t: 'stealth', at: 'drayRoof', n: 3, text: 'Get past the Greycoats on the roof' },
    { t: 'enter', room: 'dray', text: 'Enter Dray Cableworks' },
    { t: 'scene', id: 'dray' },
    { t: 'enter', room: 'archive', text: 'Find the archive under Scholars\' Reach' },
    { t: 'clues', at: 'archive', found: ["Ruth's report: THE EAST GATE WILL FAIL", 'A receipt: "Read. Not acted on. A. Roe"', 'A plan to drown Greywater on purpose'], text: 'Search the drowned archive' },
    { t: 'scene', id: 'archive' },
  ] },
  { id: 'm12', act: 3, title: 'Breakwater', blurb: 'The east gate. Tonight.', start: 'basin', hour: 23, weather: 'storm', xp: 750, rank: -60, steps: [
    { t: 'go', at: 'basin', time: 60, text: 'Reach the flood basin before the gate goes' },
    { t: 'fight', at: 'basin', waves: [['greycoat', 'greycoat', 'spark']], text: 'Clear the gatehouse' },
    { t: 'boss', boss: 'breakwater', at: 'basin', text: 'Stop Breakwater' },
    { t: 'scene', id: 'breach' },
  ] },

  { id: 'm13', act: 4, title: 'Bad Reviews', blurb: 'Nobody is cheering. Go anyway.', start: 'greyStreet', hour: 8, weather: 'rain', xp: 500, rank: 70, steps: [
    { t: 'scene', id: 'reviews' },
    { t: 'rescue', at: 'greyStreet', n: 6, text: 'Bring people down from the upper floors' },
    { t: 'hold', at: 'boardwalk', n: 3, label: 'Brace the wall', text: 'Shore up the boardwalk' },
    { t: 'fight', at: 'boardwalk', waves: [['scrapper', 'scrapper', 'slinger'], ['hauler', 'scrapper', 'scrapper']], text: 'Stop the looters' },
    { t: 'scene', id: 'soup' },
  ] },
  { id: 'm14', act: 4, title: "Kech's Line", blurb: 'She has built her own harness. It mostly works.', start: 'scholarRoof', hour: 13, weather: 'cloud', xp: 550, rank: 40, steps: [
    { t: 'scene', id: 'harness' },
    { t: 'rings', from: 'scholarRoof', to: 'greyRoof', n: 10, time: 95, text: 'Teach Kech the high route' },
    { t: 'fight', at: 'greyStreet', ally: true, waves: [['greycoat', 'spark', 'greycoat'], ['hauler', 'hauler', 'slinger'], ['spark', 'greycoat', 'greycoat']], text: 'Hold the street together' },
    { t: 'scene', id: 'kechChoice' },
  ] },
  { id: 'm15', act: 4, title: "Sol's Crossing", blurb: 'Sol has the proof and a very slow boat.', start: 'ferry', hour: 17, weather: 'fog', xp: 600, rank: 35, love: 6, steps: [
    { t: 'scene', id: 'crossing' },
    { t: 'fight', at: 'ferry', waves: [['greycoat', 'slinger', 'greycoat'], ['spark', 'hauler', 'slinger']], text: 'Hold the landing while Sol casts off' },
    { t: 'chase', from: 'ferry', time: 85, text: 'Stop the van carrying the stolen charts' },
    { t: 'scene', id: 'publish' },
  ] },
  { id: 'm16', act: 4, title: 'Harbour Control', blurb: 'Fifteen years he has been the voice in your ear.', start: 'harbourRoof', hour: 19, weather: 'storm', xp: 700, rank: 40, steps: [
    { t: 'stealth', at: 'harbourRoof', n: 4, text: 'Blind the lookouts around Harbour Control' },
    { t: 'go', at: 'control', text: 'Climb Harbour Control' },
    { t: 'scene', id: 'roe' },
    { t: 'fight', at: 'controlYard', waves: [['greycoat', 'spark', 'greycoat', 'slinger'], ['hauler', 'spark', 'hauler']], text: 'Fight your way out' },
  ] },

  { id: 'm17', act: 5, title: 'All Hands', blurb: 'Six hours to move forty thousand people uphill.', start: 'hospital', hour: 20, weather: 'storm', xp: 700, rank: 80, steps: [
    { t: 'scene', id: 'hands' },
    { t: 'rescue', at: 'hospital', n: 5, time: 140, text: 'Evacuate the hospital' },
    { t: 'rescue', at: 'basin', n: 5, time: 150, text: 'Evacuate the basin' },
    { t: 'hold', at: 'bridge', n: 2, label: 'Lash the bridge', text: 'Keep the bridge standing' },
  ] },
  { id: 'm18', act: 5, title: 'The Turbine Road', blurb: 'The only way to the Barrage is through everybody he hired.', start: 'yard', hour: 22, weather: 'storm', xp: 750, rank: 40, steps: [
    { t: 'fight', at: 'yard', ally: true, waves: [['scrapper', 'greycoat', 'spark', 'slinger'], ['hauler', 'greycoat', 'spark'], ['hauler', 'hauler', 'spark', 'greycoat']], text: 'Break through the harbour yard' },
    { t: 'rings', from: 'harbourRoof', to: 'barrage', n: 8, time: 90, text: 'Swing for the Barrage' },
    { t: 'hold', at: 'barrageEast', n: 3, label: 'Reset the gate motor', text: 'Restart the east gate motors' },
  ] },
  { id: 'm19', act: 5, title: 'The Barometer', blurb: 'He would drown a district to save a city. He is not even lying.', start: 'barrage', hour: 3, weather: 'storm', xp: 1200, rank: 90, steps: [
    { t: 'scene', id: 'final' },
    { t: 'boss', boss: 'barometer', at: 'barrage', text: 'Stop Ansel Roe' },
    { t: 'scene', id: 'hold' },
  ] },
  { id: 'm20', act: 5, title: 'Morning Tide', blurb: 'The water is going down.', start: 'loftDoor', hour: 6.4, weather: 'clear', xp: 500, rank: 30, steps: [
    { t: 'enter', room: 'loft', text: 'Go home' },
    { t: 'scene', id: 'morning' },
    { t: 'scene', id: 'ending' },
  ] },
];

export const SCENES: Record<string, SceneDef> = {
  open: { at: 'loftRoof', cast: ['idris', 'sol'], hour: 5.6, lines: [
    { who: 'narrator', shot: 'crane', text: 'Port Meridian sits four metres below the sea. A wall keeps the water out.' },
    { who: 'narrator', shot: 'crane', text: 'Most nights, somebody has to keep everything else up.' },
    { who: 'sol', shot: 'wide', mood: 'wry', text: 'You have been splicing tram cable since nine. You know normal people sleep up here in chairs, not standing?' },
    { who: 'idris', shot: 'close', mood: 'happy', text: 'I was resting my eyes. Heroically.' },
    { who: 'sol', shot: 'close', mood: 'happy', text: 'Noodles at nine. You promised, and I wrote it on a chart, so it is legally a coastline.' },
    { who: 'idris', shot: 'two', text: 'What if somebody falls off something?', choice: [
      { text: 'I will be there. On time.', fx: { love: 3, flag: 'promised' }, reply: [{ who: 'sol', mood: 'happy', text: 'Look at you, making promises before sunrise.' }] },
      { text: 'I will try. You know how it goes.', fx: { love: 1 }, reply: [{ who: 'sol', mood: 'wry', text: 'I do know how it goes. That is why I order for you.' }] },
      { text: 'Order without me if I am late.', fx: { love: -1 }, reply: [{ who: 'sol', mood: 'sad', text: 'I always do.' }] },
    ] },
    { who: 'roe', shot: 'low', mood: 'calm', text: 'Harbour Control to Halyard. Tram nine is off its line above the Terraces. Three aboard. Fly well, son.' },
    { who: 'sol', shot: 'close', mood: 'worried', text: 'Go. Put the hood up. It is cold.' },
  ] },
  tram: { at: 'terraceStreet', cast: ['idris', 'citizen'], suited: true, lines: [
    { who: 'citizen', shot: 'wide', mood: 'worried', text: 'They were waiting for it. Before it even fell. Like they had a timetable.' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'You did well to hold on. Sit, breathe, let the medic fuss.' },
    { who: 'idris', shot: 'low', text: 'Control, this bolt is from the Barrage. Why would salvagers carry a piece of the sea wall?' },
    { who: 'roe', shot: 'close', mood: 'calm', text: 'Leave it with me. Get some breakfast, Idris. That is an order from an old man with a kettle.' },
  ] },
  noodles: { at: 'noodles', cast: ['idris', 'sol'], hour: 9.2, lines: [
    { who: 'sol', shot: 'wide', mood: 'happy', text: 'Four minutes late. A personal best. I am having it framed.' },
    { who: 'sol', shot: 'close', mood: 'worried', text: 'Look at this. I sounded Greywater from the ferry last night. The bottom is not where it was in spring.' },
    { who: 'idris', shot: 'over', text: 'Silt?' },
    { who: 'sol', shot: 'close', text: 'Silt fills things. This is emptying. Something is pulling sand out from under the wall.' },
    { who: 'idris', shot: 'two', text: 'You think the Barrage is leaking.', choice: [
      { text: 'Then we find out together.', fx: { love: 4, flag: 'team' }, reply: [{ who: 'sol', mood: 'happy', text: 'Say "together" again and I will let you carry the sounding lead.' }] },
      { text: 'Please be careful who you tell.', fx: { love: 0 }, reply: [{ who: 'sol', mood: 'wry', text: 'I am telling you. You are not careful either.' }] },
    ] },
    { who: 'citizen', shot: 'low', mood: 'worried', text: 'They are smashing up the market! Somebody call the Watch!' },
    { who: 'sol', shot: 'close', mood: 'wry', text: 'Go on, somebody. I will finish your egg.' },
  ] },
  market: { at: 'market', cast: ['idris', 'citizen'], suited: true, lines: [
    { who: 'citizen', shot: 'wide', mood: 'happy', text: 'Is it true you do not get paid? For any of it?' },
    { who: 'idris', shot: 'close', mood: 'wry', text: 'I get noodles. Half of them, today.' },
    { who: 'lunt', shot: 'crane', mood: 'calm', text: 'This is Perpetua Lunt with the evening notices. The masked volunteer gave a brisk matinee in Kite Market. Entrance, thrilling. Landing, untidy. Three stars.' },
  ] },
  cadet: { at: 'station', cast: ['idris', 'kech', 'pa'], suited: true, lines: [
    { who: 'pa', shot: 'wide', mood: 'happy', text: 'This is Nkechi Abara. First cadet in ten years to finish the wall climb. Then she asked if there was a harder one.' },
    { who: 'kech', shot: 'close', mood: 'wry', text: 'You swing on the wrong foot. No offence. You load the left line, so you always drift right.' },
    { who: 'idris', shot: 'close', mood: 'wry', text: 'No offence taken. Who told you that?' },
    { who: 'kech', shot: 'low', mood: 'happy', text: 'Nobody. I timed you. Forty-one nights. Race you to the bank roof?' },
    { who: 'pa', shot: 'two', mood: 'wry', text: 'I am retired. I saw nothing.' },
  ] },
  roof: { at: 'bankRoof', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'happy', text: 'I took the stairs, the drainpipe and somebody\'s balcony. You have a magnet coat. It is not really a fair race.' },
    { who: 'idris', shot: 'close', text: 'What do you want, Kech?', choice: [
      { text: 'Come out with me sometime. Watch first.', fx: { flag: 'kechTrust', rank: 5 }, reply: [{ who: 'kech', mood: 'happy', text: 'Watch first. Yes. Absolutely. I am extremely good at watching.' }] },
      { text: 'Finish your training. Then ask me.', fx: { flag: 'kechWait' }, reply: [{ who: 'kech', mood: 'sad', text: 'People keep saying "then" to me.' }] },
    ] },
    { who: 'roe', shot: 'low', mood: 'calm', text: 'Halyard, pile-up on High Street. A tram cable has come down across both lanes. Quick as you like.' },
  ] },
  gantryEnd: { at: 'yard', cast: ['idris', 'gantry'], suited: true, lines: [
    { who: 'gantry', shot: 'low', mood: 'angry', text: 'Thirty years I loaded ships in this yard. They sold it, and nobody sent me so much as a card.' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'So you took valves out of the thing that keeps your own street dry.' },
    { who: 'gantry', shot: 'close', mood: 'sad', text: 'The Barometer said they were spares. He said it so kindly. Five crews, one set of orders. None of us ever saw his face.' },
    { who: 'idris', shot: 'wide', mood: 'worried', text: 'Five crews. That is not a crime wave. That is a schedule.' },
  ] },
  map: { at: 'maproom', cast: ['idris', 'sol'], lines: [
    { who: 'sol', shot: 'wide', text: 'Fifteen years of soundings, one on top of the other. Watch the east gate.' },
    { who: 'idris', shot: 'over', mood: 'worried', text: 'It is walking.' },
    { who: 'sol', shot: 'close', mood: 'worried', text: 'A hand every year. And each time somebody should have written it down, the page is missing. Who removes a page from a tide table?' },
    { who: 'idris', shot: 'close', text: 'Somebody who has read it.' },
    { who: 'sol', shot: 'two', mood: 'happy', text: 'There is a tide mark in Greywater I want checked. And it is Thursday, so remember about tonight.', choice: [
      { text: 'Your birthday. Eight o\'clock.', fx: { love: 5, flag: 'remembered' }, reply: [{ who: 'sol', mood: 'happy', text: 'He knows! Somebody ring the bells.' }] },
      { text: 'Tonight. Right. Of course.', fx: { love: -3 }, reply: [{ who: 'sol', mood: 'wry', text: 'You have the face of a man looking for a calendar.' }] },
    ] },
  ] },
  birthday: { at: 'boardwalk', cast: ['idris', 'roe'], suited: true, hour: 19.8, lines: [
    { who: 'idris', shot: 'close', mood: 'sad', text: 'R.C. That is my mother\'s mark. She was down here. Fifteen years ago, she was measuring this.' },
    { who: 'roe', shot: 'low', mood: 'calm', text: 'Halyard. Warehouse alarm in the harbour. Nobody hurt. It could wait for the Watch. It could also not.' },
    { who: 'idris', shot: 'wide', text: 'It is ten to eight.', choice: [
      { text: 'The Watch can have this one. I have a birthday.', fx: { love: 8, flag: 'cameHome' }, reply: [{ who: 'sol', mood: 'happy', shot: 'close', text: 'On the line: "You are early. I had a whole speech ready about you being late. Get up here."' }] },
      { text: 'Send me the address.', fx: { love: -7, rank: 20, flag: 'missedBirthday' }, reply: [{ who: 'sol', mood: 'sad', shot: 'close', text: 'On the line, much later: "I kept you a slice. It is fine. It is not fine. Goodnight, Idris."' }] },
    ] },
  ] },
  choirEnd: { at: 'opera', cast: ['idris', 'choir', 'dray'], suited: true, lines: [
    { who: 'choir', shot: 'low', mood: 'angry', text: 'You hear a noise. I hear the note this city is built on. Strike it properly and every pane, every pipe, every gate opens.' },
    { who: 'idris', shot: 'close', mood: 'worried', text: 'Gate. Which gate?' },
    { who: 'choir', shot: 'close', mood: 'wry', text: 'Ask the one who tuned us.' },
    { who: 'dray', shot: 'wide', mood: 'calm', text: 'Henrike Dray, Dray Cableworks. I own the glass you are standing on. Thank you. Do send your invoice. Do not send your questions.' },
  ] },
  kechAsk: { at: 'watch', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'worried', text: 'They took an ambulance. With people in it. I counted two in the back and I did not freeze, I came to get you.' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'That was exactly right. Which way?' },
    { who: 'kech', shot: 'low', text: 'East. And I am coming.', when: 'kechTrust' },
    { who: 'kech', shot: 'low', mood: 'angry', text: 'East. I am coming. You can be cross about it later.', when: '!kechTrust' },
  ] },
  kechThanks: { at: 'hospital', cast: ['idris', 'kech', 'medic'], suited: true, lines: [
    { who: 'medic', shot: 'wide', mood: 'happy', text: 'All three stable. Whoever kept pressure on that leg saved it.' },
    { who: 'kech', shot: 'close', mood: 'sad', text: 'My hands will not stop shaking.' },
    { who: 'idris', shot: 'two', text: '', choice: [
      { text: 'Mine still do. Every time. You did it anyway.', fx: { flag: 'kechTrust', rank: 6 }, reply: [{ who: 'kech', mood: 'happy', text: 'Every time? Good. I mean, not good. But good.' }] },
      { text: 'Then sit until they do. That is part of the job.', fx: { rank: 6 }, reply: [{ who: 'kech', mood: 'calm', text: 'Nobody puts sitting on the poster.' }] },
    ] },
  ] },
  betrayal: { at: 'opera', cast: ['idris', 'magpie'], suited: true, lines: [
    { who: 'magpie', shot: 'low', mood: 'wry', text: 'All right! Wings down. You want the buyer? I record everyone. Professional habit. Listen.' },
    { who: 'roe', shot: 'close', mood: 'calm', text: 'On the recording: "Leave the east gate valves until last. And please, nobody is to hurt the boy."' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'Play it again.' },
    { who: 'magpie', shot: 'close', mood: 'sad', text: 'Oh. You know him. I am sorry. That is a rotten way to hear it.' },
    { who: 'roe', shot: 'crane', mood: 'sad', text: 'Idris. I had hoped to have longer. Your harness runs on my signal. I am switching it off now. Do climb down carefully.' },
    { who: 'idris', shot: 'low', mood: 'angry', text: 'Ansel! Ansel, talk to me!' },
  ] },
  deadair: { at: 'loft', cast: ['idris', 'pa', 'sol'], lines: [
    { who: 'pa', shot: 'wide', mood: 'sad', text: 'He stood beside me at your mother\'s funeral. He held the umbrella.' },
    { who: 'sol', shot: 'close', mood: 'worried', text: 'You walked home from the Opera. In the rain. Without telling me.', when: 'missedBirthday' },
    { who: 'sol', shot: 'close', mood: 'calm', text: 'You are home. That is the first thing. Everything else is the second thing.', when: '!missedBirthday' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'He taught me every call sign I know.', choice: [
      { text: 'I should have told you sooner. All of it.', fx: { love: 6 }, reply: [{ who: 'sol', mood: 'calm', text: 'Yes. You should. Come here.' }] },
      { text: 'I need to fix this myself.', fx: { love: -5 }, reply: [{ who: 'sol', mood: 'angry', text: 'Of course you do. That worked so well last time.' }] },
    ] },
    { who: 'pa', shot: 'low', mood: 'wry', text: 'Ruth built that harness before Ansel ever plugged a radio into it. There is a hand crank under the left strap. Turn it, you daft boy.' },
    { who: 'sol', shot: 'two', text: 'His signal came from under Greywater. Pump Station Nine. I can draw you a way in.' },
  ] },
  pumps: { at: 'pumps', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'worried', text: 'These pumps were not broken. They were turned off. On a timer.' },
    { who: 'idris', shot: 'close', mood: 'angry', text: 'He is letting the water build up behind the east gate. He wants one flood, where he chooses, when he chooses.' },
    { who: 'kech', shot: 'close', mood: 'sad', text: 'I live behind the east gate.' },
  ] },
  twofloods: { at: 'bridge', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'worried', text: 'The school is taking water on the ground floor. The ferry has lost its engine and it is drifting at the weir.' },
    { who: 'idris', shot: 'close', mood: 'worried', text: 'The school first, then the ferry. I cannot be in two places.', choice: [
      { text: 'Kech, keep the ferry talking until I get there.', fx: { flag: 'kechFerry', rank: 10 }, reply: [{ who: 'kech', mood: 'calm', text: 'Talking. I can do talking. Go!' }] },
      { text: 'Stay here where it is safe. That is an order.', fx: { flag: 'kechBenched' }, reply: [{ who: 'kech', mood: 'angry', text: 'There are people on that boat and you are giving me an order?' }] },
    ] },
  ] },
  afterflood: { at: 'ferry', cast: ['idris', 'citizen', 'kech'], suited: true, lines: [
    { who: 'citizen', shot: 'wide', mood: 'sad', text: 'We rang Harbour Control. Over and over. Nobody answered.' },
    { who: 'kech', shot: 'close', mood: 'calm', text: 'I did all the verses of a very rude rowing song. They stayed awake.', when: 'kechFerry' },
    { who: 'kech', shot: 'close', mood: 'angry', text: 'Four more minutes and it would have gone over. I could have been here.', when: 'kechBenched' },
    { who: 'lunt', shot: 'crane', mood: 'worried', text: 'Perpetua Lunt. There will be no stars this evening. Please check on your neighbours.' },
  ] },
  dray: { at: 'dray', cast: ['idris', 'dray'], suited: true, lines: [
    { who: 'dray', shot: 'wide', mood: 'angry', text: 'You came through the roof. There is a perfectly good bell.' },
    { who: 'idris', shot: 'close', mood: 'angry', text: 'Your Greycoats are guarding the pumps he switched off.' },
    { who: 'dray', shot: 'close', mood: 'worried', text: 'I hire them to Harbour Control. I have done for years. Ansel said the wall needed guards. I paid for the wall, I paid for the guards. What have I been paying for?' },
    { who: 'idris', shot: 'over', text: '', choice: [
      { text: 'Then help me finish it. Open your yards as shelters.', fx: { flag: 'drayAlly', rank: 15 }, reply: [{ who: 'dray', mood: 'calm', text: 'Fourteen warehouses. Dry, heated and shamefully empty. Done.' }] },
      { text: 'You never asked. That is on you.', fx: { flag: 'drayShamed' }, reply: [{ who: 'dray', mood: 'sad', text: 'No. I did not ask. Take the archive key and go.' }] },
    ] },
  ] },
  archive: { at: 'archive', cast: ['idris', 'sol'], lines: [
    { who: 'sol', shot: 'wide', mood: 'sad', text: 'She knew. Your mother knew to the centimetre.' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'She told him. She handed it to him and went out on that lifeboat trusting he would send it on.' },
    { who: 'sol', shot: 'close', mood: 'calm', text: 'The missing pages. All of them, in order. He kept them. Who keeps the evidence?' },
    { who: 'idris', shot: 'low', mood: 'worried', text: 'Somebody who has been trying to forgive himself for fifteen years.' },
  ] },
  breach: { at: 'basin', cast: ['idris', 'breakwater', 'pa'], suited: true, lines: [
    { who: 'breakwater', shot: 'low', mood: 'sad', text: 'You are too late, volunteer. I was only ever the noise. He opened it from the tower.' },
    { who: 'narrator', shot: 'crane', text: 'At 23:52 the east gate failed. The sea came into Greywater one street at a time.' },
    { who: 'pa', shot: 'close', mood: 'sad', text: 'The house is gone, lad. The pigeons got out. I got out. The house is gone.' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'I was right here. I was standing right here.' },
    { who: 'lunt', shot: 'crane', mood: 'sad', text: 'Many of you are asking where Halyard was. So am I.' },
  ] },
  reviews: { at: 'greyStreet', cast: ['idris', 'citizen', 'sol'], suited: true, lines: [
    { who: 'citizen', shot: 'wide', mood: 'angry', text: 'Oh, now he turns up. Mind the carpet. It is under there somewhere.' },
    { who: 'sol', shot: 'close', mood: 'calm', text: 'You do not have to say anything clever. Just carry things.' },
    { who: 'idris', shot: 'close', text: '', choice: [
      { text: 'You are right to be angry. Where do I start?', fx: { rank: 25, flag: 'humble' }, reply: [{ who: 'citizen', mood: 'sad', text: 'Fourth floor. My mother will not leave without the cat.' }] },
      { text: 'I did everything I could.', fx: { rank: -5 }, reply: [{ who: 'citizen', mood: 'angry', text: 'Good for you. Fourth floor. Bring a rope.' }] },
    ] },
  ] },
  soup: { at: 'boardwalk', cast: ['idris', 'pa', 'citizen'], suited: true, hour: 18.5, lines: [
    { who: 'pa', shot: 'wide', mood: 'calm', text: 'Two hundred bowls. Somebody\'s aunt has taken over the kitchen and I am frightened of her.' },
    { who: 'citizen', shot: 'close', mood: 'calm', text: 'You came back three times for that cat.' },
    { who: 'idris', shot: 'close', mood: 'wry', text: 'It was a very strong cat.' },
    { who: 'pa', shot: 'two', mood: 'happy', text: 'Your mother never got thanked either. She used to say: they are not an audience, they are the neighbours.' },
  ] },
  harness: { at: 'scholarRoof', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'happy', text: 'Bicycle chain, two of your mother\'s spools, and a sail from the boat club. I call it the Second Draft.' },
    { who: 'idris', shot: 'close', mood: 'worried', text: 'What happened to the first draft?' },
    { who: 'kech', shot: 'close', mood: 'wry', text: 'We do not discuss the first draft.' },
  ] },
  kechChoice: { at: 'greyStreet', cast: ['idris', 'kech'], suited: true, lines: [
    { who: 'kech', shot: 'wide', mood: 'calm', text: 'So. When he goes for the wall. Am I on the line or not?' },
    { who: 'idris', shot: 'close', text: '', choice: [
      { text: 'You are on the line. Beside me.', fx: { flag: 'kechPartner', rank: 10 }, reply: [{ who: 'kech', mood: 'happy', text: 'I am going to be so calm about this.' }] },
      { text: 'You lead the evacuation. They trust you.', fx: { flag: 'kechLead', rank: 15 }, reply: [{ who: 'kech', mood: 'calm', text: 'That is not the exciting one. It is the important one, though. Fine. Yes.' }] },
    ] },
  ] },
  crossing: { at: 'ferry', cast: ['idris', 'sol'], suited: true, lines: [
    { who: 'sol', shot: 'wide', mood: 'calm', text: 'Every missing page, copied. If this boat gets to the printers, the whole city can read it by morning.' },
    { who: 'idris', shot: 'close', mood: 'worried', text: 'They will come for you. Not me. You.' },
    { who: 'sol', shot: 'close', mood: 'wry', text: 'I pilot a ferry through that weir in the dark, twice a day, with schoolchildren aboard. Let them come.' },
  ] },
  publish: { at: 'ferry', cast: ['idris', 'sol'], suited: true, hour: 19, lines: [
    { who: 'sol', shot: 'wide', mood: 'worried', text: 'If I print tonight, there will be panic on the bridges. If I wait until people are moving, he gets a day\'s warning.' },
    { who: 'idris', shot: 'two', text: 'It is your work. What do you need from me?', choice: [
      { text: 'Print it. People deserve to know.', fx: { love: 5, flag: 'printed' }, reply: [{ who: 'sol', mood: 'happy', text: 'Front page. With my name on it. My actual name.' }] },
      { text: 'Wait a day. Let us get them uphill first.', fx: { love: 2, rank: 20, flag: 'waited' }, reply: [{ who: 'sol', mood: 'calm', text: 'One day. Then I print it, even if it is raining fish.' }] },
      { text: 'Give it to me. I will handle it.', fx: { love: -8 }, reply: [{ who: 'sol', mood: 'angry', text: 'No. Try that sentence again some time when you are less tired.' }] },
    ] },
    { who: 'sol', shot: 'close', mood: 'calm', text: 'When this is over I want one week. No radio. Just us and a boat and bad weather.' },
  ] },
  roe: { at: 'control', cast: ['idris', 'roe'], suited: true, lines: [
    { who: 'roe', shot: 'wide', mood: 'calm', text: 'You came up the outside. She always did, too. Tea?' },
    { who: 'idris', shot: 'close', mood: 'angry', text: 'Greywater, Ansel. Eleven streets.' },
    { who: 'roe', shot: 'close', mood: 'sad', text: 'The wall will fail this winter. All of it. I have done that sum every night since Ruth gave me the figures. If Greywater goes under, the load shifts and the rest stands. Eleven streets, or four hundred.' },
    { who: 'idris', shot: 'low', mood: 'sad', text: 'You could have told someone. You had fifteen years. We could have mended it.', choice: [
      { text: 'Help me mend it now.', fx: { flag: 'offeredRoe' }, reply: [{ who: 'roe', mood: 'sad', text: 'I would have liked that. There is a storm tide at four in the morning, and I do not have your faith in people.' }] },
      { text: 'My mother died trusting you.', fx: { flag: 'accusedRoe' }, reply: [{ who: 'roe', mood: 'sad', text: 'Yes. I think of very little else.' }] },
    ] },
    { who: 'roe', shot: 'crane', mood: 'calm', text: 'At four, I open what is left of the gate. Take your grandfather uphill, Idris. Please.' },
  ] },
  hands: { at: 'hospital', cast: ['idris', 'sol', 'kech', 'dray'], suited: true, lines: [
    { who: 'sol', shot: 'wide', mood: 'calm', text: 'High ground, here, here and here. Ferries take the basin. Trams take the hill.' },
    { who: 'dray', shot: 'close', mood: 'calm', text: 'My warehouses are open. My people are carrying blankets. One of them hugged me. It was dreadful.', when: 'drayAlly' },
    { who: 'dray', shot: 'close', mood: 'sad', text: 'I am late to this. I have brought every truck I own.', when: '!drayAlly' },
    { who: 'kech', shot: 'close', mood: 'calm', text: 'Cadets on every corner. Orange scarves. If you are lost, find a scarf.' },
    { who: 'lunt', shot: 'crane', mood: 'calm', text: 'This is Perpetua Lunt. I have spent years in the stalls. Tonight I am driving a bus. Come out, come uphill, bring the neighbours.' },
  ] },
  final: { at: 'barrage', cast: ['idris', 'roe'], suited: true, lines: [
    { who: 'roe', shot: 'crane', mood: 'sad', text: 'Listen to it. That is the whole sea, leaning.' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'Look behind you. Look at the lights on the hill. Forty thousand people, Ansel. They moved. You only had to ask.' },
    { who: 'roe', shot: 'close', mood: 'worried', text: 'Then no one will be hurt when I open it.' },
    { who: 'idris', shot: 'low', mood: 'angry', text: 'It is their home. You do not get to do the sum without them.' },
  ] },
  hold: { at: 'barrage', cast: ['idris', 'roe', 'sol'], suited: true, lines: [
    { who: 'narrator', shot: 'crane', text: 'The gate motors catch. The east gate begins to close. The walkway under Ansel Roe does not hold.' },
    { who: 'roe', shot: 'low', mood: 'sad', text: 'Let go of the line, Idris. You will need both hands for the brake.' },
    { who: 'idris', shot: 'close', mood: 'worried', text: '', choice: [
      { text: 'Hold him. Hold everything.', fx: { flag: 'savedRoe', rank: 30 }, reply: [{ who: 'sol', shot: 'wide', mood: 'calm', text: 'Then I have the brake! I am a ferry pilot, you idiot, I brought a boat!' }, { who: 'roe', mood: 'sad', text: 'Ruth would have done exactly that. It is why I could never look at you for long.' }] },
      { text: 'Take the brake. Save the wall.', fx: { flag: 'lostRoe', rank: 10 }, reply: [{ who: 'roe', shot: 'crane', mood: 'calm', text: 'Good lad.' }, { who: 'sol', mood: 'sad', text: 'I have got you. I have got you. Come away from the edge.' }] },
    ] },
    { who: 'narrator', shot: 'crane', text: 'At 04:11 the tide turned.' },
  ] },
  morning: { at: 'loft', cast: ['idris', 'pa', 'kech'], lines: [
    { who: 'pa', shot: 'wide', mood: 'happy', text: 'The pigeons came back. All but Admiral. Admiral has standards.' },
    { who: 'kech', shot: 'close', mood: 'happy', text: 'They are calling a meeting. The whole city. How to mend the wall properly. With chairs and everything.' },
    { who: 'kech', shot: 'close', mood: 'wry', text: 'And Lunt gave us five stars. Us. Plural. I have had it laminated.' },
    { who: 'pa', shot: 'low', mood: 'calm', text: 'Go up on the roof, lad. Somebody is waiting.' },
  ] },
  ending: { at: 'loftRoof', cast: ['idris', 'sol'], hour: 6.6, lines: [] },
};

export const ENDINGS: Record<string, { title: string; lines: SceneDef['lines'] }> = {
  harbour: { title: 'Safe Harbour', lines: [
    { who: 'sol', shot: 'wide', mood: 'happy', text: 'You are on time. I had to sit down.' },
    { who: 'idris', shot: 'close', mood: 'happy', text: 'I told Control I was off for a week. Then I remembered I am Control now. I was very understanding.' },
    { who: 'sol', shot: 'close', mood: 'happy', text: 'I redrew the city last night. First chart in fifteen years with nothing missing. I put us on it. There.' },
    { who: 'idris', shot: 'two', mood: 'happy', text: 'That is a very small dot.' },
    { who: 'sol', shot: 'two', mood: 'happy', text: 'It is to scale. Come on. The boat is packed.' },
    { who: 'narrator', shot: 'crane', text: 'Below them people were already out, sweeping, calling to each other across the water. Somebody had hung a yellow coat from the Meridian Light.' },
  ] },
  keeper: { title: 'The Keeper of the Line', lines: [
    { who: 'sol', shot: 'wide', mood: 'sad', text: 'They love you, you know. Listen to them down there.' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'I gave them the best of it. I did not leave you enough.' },
    { who: 'sol', shot: 'close', mood: 'calm', text: 'No. You did not. I am taking the ferry north for the spring. I am not saying goodbye. I am saying you know where the landing is.' },
    { who: 'idris', shot: 'low', mood: 'calm', text: 'I will learn the timetable.' },
    { who: 'narrator', shot: 'crane', text: 'The city had its keeper. He stood a long while on the roof, and then a bell rang somewhere, and he went.' },
  ] },
  quiet: { title: 'The Quiet Shift', lines: [
    { who: 'sol', shot: 'wide', mood: 'calm', text: 'Half of them still think you were late.' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'Half of them are right.' },
    { who: 'sol', shot: 'close', mood: 'happy', text: 'I know what you did. Pa knows. Kech has a list with diagrams. Is that enough?' },
    { who: 'idris', shot: 'two', mood: 'happy', text: 'It is noodles at nine and you in that terrible hat. It is plenty.' },
    { who: 'narrator', shot: 'crane', text: 'No statue, no stars. Just the tram running on time, and two people who knew why.' },
  ] },
  tide: { title: 'Low Water', lines: [
    { who: 'narrator', shot: 'wide', text: 'The roof was empty. There was a chart weighted down with a cup, and a line in Sol\'s hand: "Gone to sound the north channel. Mend what you can."' },
    { who: 'idris', shot: 'close', mood: 'sad', text: 'All right. All right. Start with one thing.' },
    { who: 'kech', shot: 'low', mood: 'calm', text: 'On the line: "Tram four is stuck again. I could do it alone. I would rather not."' },
    { who: 'idris', shot: 'close', mood: 'calm', text: 'On my way.' },
    { who: 'narrator', shot: 'crane', text: 'The tide goes out. It is also, every single day, a thing that comes back.' },
  ] },
};
