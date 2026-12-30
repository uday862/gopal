const GAMES = [
  { id: 'hill-race', title: "Gopal's Hill Race", order: 1 },
  { id: 'gopal-flight', title: 'Gopal Flight', order: 2 },
  { id: 'gate-climber', title: 'Gate Climber 3D', order: 3 },
  { id: 'photo-puzzle', title: 'Photo Puzzle', order: 4 },
  { id: 'balloon-pop', title: 'Balloon Pop', order: 5 },
  { id: 'maths-jump', title: 'Maths Jump', order: 6 },
  { id: 'memory-match', title: 'Memory Match', order: 7 },
  { id: 'bike-race', title: 'Bike Race', order: 8 },
];

const GAME_IDS = new Set(GAMES.map((g) => g.id));
const LEVELS = ['easy', 'medium', 'hard'];
const LEVEL_SET = new Set(LEVELS);

module.exports = { GAMES, GAME_IDS, LEVELS, LEVEL_SET };
