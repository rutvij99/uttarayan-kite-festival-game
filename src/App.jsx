import React, { useState, useEffect } from 'react';
import { Wind, Origami, Disc, Swords, Star, RefreshCw, Trophy, Crown, Check, Diamond } from 'lucide-react';

// --- Constants & Setup ---
const COLORS = {
  Red: '#ef4444', Blue: '#3b82f6', Green: '#10b981', 
  Yellow: '#eab308', Orange: '#f97316', Purple: '#a855f7'
};

const FALLEN_COLORS = ['#06b6d4', '#d946ef', '#84cc16', '#f8fafc']; 
const SKY_REWARDS = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];

const createDeck = () => [1, 2, 3, 4, 5, 6];

const shuffle = (array) => {
  let currentIndex = array.length, randomIndex;
  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
  }
  return array;
};

const INITIAL_FALLEN_KITES = shuffle([
  ...Array(8).fill(FALLEN_COLORS[0]), ...Array(8).fill(FALLEN_COLORS[1]),
  ...Array(7).fill(FALLEN_COLORS[2]), ...Array(7).fill(FALLEN_COLORS[3])
]);

// --- Scoring Helpers ---
const calculateSetScore = (kites) => {
  let counts = {};
  FALLEN_COLORS.forEach(c => counts[c] = 0);
  kites.forEach(k => { if (counts[k] !== undefined) counts[k]++; });
  
  let score = 0;
  while (true) {
    let keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    let uniqueColors = 0;
    for (let i = 0; i < keys.length; i++) {
      if (counts[keys[i]] > 0) {
        uniqueColors++;
        counts[keys[i]]--;
      }
    }
    if (uniqueColors === 0) break;
    if (uniqueColors === 1) score += 1;
    if (uniqueColors === 2) score += 3;
    if (uniqueColors === 3) score += 6;
    if (uniqueColors === 4) score += 10;
  }
  return score;
};

// --- Reusable Component Styles ---
const Card = ({ value, isManja, isBack, onClick, className = "", style = {} }) => (
  <div 
    onClick={onClick}
    className={`relative rounded-lg border-[3px] shadow-[0_4px_6px_rgba(0,0,0,0.4)] flex flex-col items-center justify-center transition-transform select-none ${isBack ? 'bg-indigo-900 border-indigo-950' : 'bg-[#fdfbf7] border-stone-300'} ${className}`}
    style={{ aspectRatio: '2.5/3.5', ...style }}
  >
    {isBack ? (
      <div className="w-full h-full border-2 border-indigo-800/50 m-1 rounded flex items-center justify-center" style={{ backgroundImage: 'radial-gradient(ellipse at center, #3730a3, #1e1b4b)' }}>
        <Origami className="text-indigo-900/50" size={32} />
      </div>
    ) : (
      <>
        <div className="absolute top-1 left-1 text-sm font-bold text-stone-800">{value}</div>
        <div className="absolute bottom-1 right-1 text-sm font-bold text-stone-800 rotate-180">{value}</div>
        <span className="text-4xl font-black text-stone-800">{value}</span>
        {isManja && (
          <div className="absolute top-1 right-1 bg-orange-500 rounded-full p-0.5 border border-orange-700 shadow-sm">
            <Disc size={12} className="text-white"/>
          </div>
        )}
      </>
    )}
  </div>
);

const Token = ({ color, icon: Icon, size = 6, label }) => (
  <div 
    className={`rounded-full border-2 shadow-[0_3px_5px_rgba(0,0,0,0.4)] flex items-center justify-center relative overflow-hidden`}
    style={{ backgroundColor: color, borderColor: 'rgba(0,0,0,0.5)', width: `${size * 0.25}rem`, height: `${size * 0.25}rem` }}
  >
    <div className="absolute inset-0 bg-gradient-to-br from-white/30 to-transparent"></div>
    {Icon && <Icon size={size * 2} className="text-white/90 drop-shadow-md z-10" />}
    {label && <span className="font-bold text-white z-10 drop-shadow-md text-sm">{label}</span>}
  </div>
);

const RewardTile = ({ value, size = 12 }) => (
  <div className={`bg-yellow-200 border-[3px] border-yellow-600 rounded-md shadow-[0_5px_10px_rgba(0,0,0,0.4)] flex items-center justify-center relative`} style={{ width: `${size * 0.25}rem`, height: `${size * 0.25}rem` }}>
    <div className="absolute inset-0 border border-yellow-100/50 m-0.5 rounded-sm bg-gradient-to-br from-white/40 to-transparent pointer-events-none"></div>
    <span className="text-2xl font-black text-yellow-900 drop-shadow-sm">{value}</span>
  </div>
);

// --- Main Application ---
export default function App() {
  const [gameState, setGameState] = useState('SETUP'); 
  const [phase, setPhase] = useState('STAKES'); 
  
  const [playerCount, setPlayerCount] = useState(4);
  const [botCount, setBotCount] = useState(3);
  
  const [players, setPlayers] = useState([]);
  const [round, setRound] = useState(1);
  const [skyRewards, setSkyRewards] = useState([...SKY_REWARDS]);
  const [currentReward, setCurrentReward] = useState(null);
  const [manjaSupply, setManjaSupply] = useState(8);
  const [fallenBag, setFallenBag] = useState([...INITIAL_FALLEN_KITES]);
  const [actions, setActions] = useState({});
  const [clashLogs, setClashLogs] = useState([]);
  const [roundWinner, setRoundWinner] = useState(null);
  
  const [summitWinners, setSummitWinners] = useState({ first: null, second: null });
  const [finalRoundsLeft, setFinalRoundsLeft] = useState(null);

  const [phantomDeck, setPhantomDeck] = useState([]);
  const [phantomDiscard, setPhantomDiscard] = useState([]);
  const [phantomAction, setPhantomAction] = useState(null);

  // Added Hot-Seat Multiplayer State
  const [activeHumanId, setActiveHumanId] = useState(null);
  const [showPassScreen, setShowPassScreen] = useState(false);

  // --- Initialization ---
  const startGame = () => {
    const totalPlayers = playerCount;
    const humanCount = totalPlayers - botCount;
    const colorKeys = Object.keys(COLORS);
    
    let newPlayers = [];
    for (let i = 0; i < totalPlayers; i++) {
      newPlayers.push({
        id: `p${i}`,
        name: i < humanCount ? `Player ${i+1}` : `Bot ${i - humanCount + 1}`,
        isBot: i >= humanCount,
        color: colorKeys[i],
        position: 0,
        hand: createDeck(),
        manja: 1,
        discard: [],
        discardManja: 0,
        kpc: 0,
        fallenKites: [],
        skyRewards: [],
        milestones: { 5: false, 10: false }
      });
    }

    setPlayers(newPlayers);
    setRound(1);
    
    let initialRewards = [...SKY_REWARDS];
    setCurrentReward(initialRewards[0]);
    setSkyRewards(initialRewards.slice(1));
    
    setManjaSupply(8);
    setFallenBag(shuffle([...INITIAL_FALLEN_KITES]));
    setActions({});
    setClashLogs([]);
    setRoundWinner(null);
    setPhantomAction(null);
    
    const humans = newPlayers.filter(p => !p.isBot);
    setActiveHumanId(humans[0].id);
    setShowPassScreen(false);

    setGameState('PLAYING');
    setPhase('STAKES');
    setFinalRoundsLeft(null);
    setSummitWinners({ first: null, second: null });
    
    if (totalPlayers === 2) {
      setPhantomDeck(shuffle(createDeck()));
      setPhantomDiscard([]);
    }
  };

  // --- Game Loop Methods ---
  const handleCommit = (playerId, actionType, cardNum = null, useManja = false) => {
    setActions(prev => ({
      ...prev,
      [playerId]: { type: actionType, card: cardNum, manja: useManja }
    }));

    // Transition to the next human player if playing hot-seat
    const humans = players.filter(p => !p.isBot);
    const currentIndex = humans.findIndex(p => p.id === playerId);
    if (currentIndex < humans.length - 1) {
      setShowPassScreen(true);
      setActiveHumanId(humans[currentIndex + 1].id);
    }
  };

  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'COMMIT') return;
    
    const humans = players.filter(p => !p.isBot);
    const humansCommitted = humans.every(h => actions[h.id]);
    
    if (humansCommitted) {
      let newActions = { ...actions };
      players.filter(p => p.isBot).forEach(bot => {
        if (bot.hand.length <= 3 && Math.random() < 0.3) {
          newActions[bot.id] = { type: 'REEL' };
        } else {
          const cardIdx = Math.floor(Math.random() * bot.hand.length);
          const card = bot.hand[cardIdx];
          const useManja = bot.manja > 0 && Math.random() < 0.4;
          newActions[bot.id] = { type: 'FLY', card, manja: useManja };
        }
      });
      setActions(newActions);
      
      if (players.length === 2) {
        let pDeck = [...phantomDeck];
        let pDiscard = [...phantomDiscard];
        if (pDeck.length === 0) {
          pDeck = shuffle([...pDiscard]);
          pDiscard = [];
        }
        const pCard = pDeck.pop();
        setPhantomAction({ card: pCard });
        setPhantomDeck(pDeck);
        setPhantomDiscard([...pDiscard, pCard]);
      }
      
      setPhase('REVEAL');
      setShowPassScreen(false);
      setActiveHumanId(humans[0].id); // Reset view to Player 1 for the reveal
    }
  }, [actions, phase, players, gameState, phantomDeck, phantomDiscard]);

  const resolveClash = () => {
    let logs = [];
    let nextPlayers = JSON.parse(JSON.stringify(players));
    let currentSupply = manjaSupply;
    let currentBag = [...fallenBag];
    let newSummitWinners = { ...summitWinners };
    
    let cardGroups = {};
    nextPlayers.forEach(p => {
      const act = actions[p.id];
      if (act && act.type !== 'REEL' && act.card) {
        if (!cardGroups[act.card]) cardGroups[act.card] = [];
        cardGroups[act.card].push(p.id);
      }
    });

    if (phantomAction) {
      if (!cardGroups[phantomAction.card]) cardGroups[phantomAction.card] = [];
      cardGroups[phantomAction.card].push('phantom');
    }

    let cutPlayers = new Set();
    let safePlayers = new Set();
    
    Object.keys(cardGroups).forEach(cardStr => {
      const cardVal = parseInt(cardStr);
      const group = cardGroups[cardStr];
      
      if (group.length > 1) {
        group.forEach(id => cutPlayers.add(id));
        let manjaUsers = group.filter(id => id !== 'phantom' && actions[id].manja);
        
        if (manjaUsers.length === 1) {
          const victorId = manjaUsers[0];
          logs.push(`${nextPlayers.find(p=>p.id===victorId).name} executed a DIRECTED CUT with Manja!`);
          group.forEach(id => {
            if (id === victorId) {
              let victor = nextPlayers.find(p => p.id === id);
              victor.kpc += 1;
            } else if (id !== 'phantom') {
              let victim = nextPlayers.find(p => p.id === id);
              victim.position = Math.max(0, victim.position - cardVal);
            }
          });
        } else {
          logs.push(`MUTUAL CUT on card ${cardVal} between ${group.length} kites!`);
          group.forEach(id => {
            if (id !== 'phantom') {
              let victim = nextPlayers.find(p => p.id === id);
              victim.position = Math.max(0, victim.position - cardVal);
            }
          });
        }
      } else {
        if (group[0] !== 'phantom') safePlayers.add(group[0]);
      }
    });

    let winnerId = null;
    let highestUnique = -1;
    
    safePlayers.forEach(id => {
      const cardVal = actions[id].card;
      if (cardVal > highestUnique) {
        highestUnique = cardVal;
        winnerId = id;
      }
    });

    if (phantomAction && cardGroups[phantomAction.card].length === 1 && phantomAction.card > highestUnique) {
      logs.push(`The Phantom Kite blocked the Sky Reward with a unique ${phantomAction.card}!`);
      winnerId = null; 
    }

    if (winnerId) {
      let winner = nextPlayers.find(p => p.id === winnerId);
      winner.position += highestUnique;
      winner.skyRewards.push(currentReward);
      logs.push(`${winner.name} won the round with a ${highestUnique} and climbed!`);
      setRoundWinner(winner.name);
    } else {
      if (!phantomAction || (phantomAction && cardGroups[phantomAction.card].length !== 1)) {
         logs.push(`No clear winner this round!`);
      }
    }

    nextPlayers.forEach(p => {
      const act = actions[p.id];
      if (act && act.type !== 'REEL' && !cutPlayers.has(p.id)) {
        if (currentBag.length > 0) {
          p.fallenKites.push(currentBag.pop());
        }
      }
    });

    nextPlayers.forEach(p => {
      const act = actions[p.id];
      if (!act) return;

      if (act.type === 'REEL') {
        p.hand = [...p.hand, ...p.discard];
        p.manja += p.discardManja;
        p.discard = [];
        p.discardManja = 0;
        logs.push(`${p.name} reeled in their string.`);
      } else {
        if (act.manja) {
          p.manja -= 1;
          p.discardManja += 1;
        }
        if (cutPlayers.has(p.id) || p.id === winnerId) {
          p.hand = p.hand.filter(c => c !== act.card);
          p.discard.push(act.card);
        } else {
          logs.push(`${p.name}'s ${act.card} safely returned to hand.`);
        }
      }

      if (p.position >= 5 && !p.milestones[5] && currentSupply > 0) {
        p.milestones[5] = true;
        p.manja += 1;
        currentSupply -= 1;
      }
      if (p.position >= 10 && !p.milestones[10] && currentSupply > 0) {
        p.milestones[10] = true;
        p.manja += 1;
        currentSupply -= 1;
      }

      if (p.position >= 15 && p.summitBonus === undefined) {
        if (!newSummitWinners.first) {
          newSummitWinners.first = p.id;
          p.summitBonus = 10;
        } else if (!newSummitWinners.second && newSummitWinners.first !== p.id) {
          newSummitWinners.second = p.id;
          p.summitBonus = 5;
        }
      } else if (p.position < 15 && p.summitBonus === undefined) {
         p.summitBonus = 0;
      }
    });

    setPlayers(nextPlayers);
    setManjaSupply(currentSupply);
    setFallenBag(currentBag);
    setClashLogs(logs);
    setSummitWinners(newSummitWinners);
    setPhase('RESOLVE');
  };

  const nextRound = () => {
    let triggered = false;
    let newRoundsLeft = finalRoundsLeft;
    
    if (finalRoundsLeft === null) {
      if (players.some(p => p.position >= 15)) {
        triggered = true;
        newRoundsLeft = 3;
        setFinalRoundsLeft(3);
      } else if (round === 15) {
        setGameState('GAMEOVER');
        return;
      }
    } else {
      newRoundsLeft -= 1;
      setFinalRoundsLeft(newRoundsLeft);
      if (newRoundsLeft === 0) {
        setGameState('GAMEOVER');
        return;
      }
    }

    let nextReward = skyRewards.length > 0 ? skyRewards[0] : 7;
    setCurrentReward(nextReward);
    setSkyRewards(skyRewards.slice(1));
    setActions({});
    setClashLogs([]);
    setRoundWinner(null);
    setPhantomAction(null);

    const humans = players.filter(p => !p.isBot);
    setActiveHumanId(humans[0].id);
    setShowPassScreen(false);

    setRound(round + 1);
    setPhase('STAKES');
  };

  const calculateFinalScores = () => {
    return players.map(p => {
      const skyPts = p.skyRewards.reduce((a, b) => a + b, 0);
      const kcPts = p.kpc * 3;
      const setPts = calculateSetScore(p.fallenKites);
      const altPts = Math.floor(p.position / 3);
      const total = skyPts + kcPts + setPts + (p.summitBonus || 0) + altPts;
      return { ...p, skyPts, kcPts, setPts, altPts, total };
    }).sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.kpc !== a.kpc) return b.kpc - a.kpc;
      return b.position - a.position;
    });
  };

  if (gameState === 'SETUP') {
    return (
      <div className="min-h-screen text-amber-50 flex items-center justify-center p-4 font-sans" style={{ backgroundImage: 'radial-gradient(ellipse at center, #92400e, #451a03)' }}>
        <div className="bg-[#fdfbf7] p-8 rounded-xl shadow-2xl max-w-md w-full border-[6px] border-amber-900 text-stone-800 relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-amber-500 text-amber-950 px-4 py-1 rounded-full font-black text-sm border-2 border-amber-900 shadow-md">
            NEW GAME
          </div>
          <div className="flex justify-center mb-6 mt-4">
            <Origami size={56} className="text-orange-600 drop-shadow-md" />
          </div>
          <h1 className="text-3xl font-black text-center mb-2 tracking-widest text-amber-900 uppercase drop-shadow-sm">Uttarayan</h1>
          <p className="text-center text-stone-500 mb-8 font-serif italic border-b-2 border-stone-200 pb-4">The Kite Festival Board Game</p>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold mb-2 text-stone-600 uppercase">Total Players (2-6)</label>
              <input 
                type="range" min="2" max="6" value={playerCount} 
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setPlayerCount(val);
                  if (botCount >= val) setBotCount(val - 1);
                }}
                className="w-full accent-amber-600"
              />
              <div className="text-center font-black text-2xl text-amber-700">{playerCount}</div>
            </div>
            
            <div>
              <label className="block text-sm font-bold mb-2 text-stone-600 uppercase">Number of Bots</label>
              <input 
                type="range" min="0" max={playerCount - 1} value={botCount} 
                onChange={(e) => setBotCount(parseInt(e.target.value))}
                className="w-full accent-amber-600"
              />
              <div className="text-center font-black text-2xl text-amber-700">{botCount}</div>
            </div>

            <button 
              onClick={startGame}
              className="w-full bg-amber-600 hover:bg-amber-500 text-white font-black py-4 px-4 rounded-lg transition-transform active:scale-95 shadow-[0_4px_0_rgb(180,83,9)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(180,83,9)] flex justify-center items-center gap-2 uppercase tracking-wide border border-amber-800"
            >
              <Wind /> Setup Table
            </button>
            {playerCount === 2 && (
              <p className="text-sm font-bold text-center text-indigo-600 mt-4 bg-indigo-50 p-2 rounded border border-indigo-200">
                👻 2-Player Rule: The Phantom Deck will be placed on the table.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'GAMEOVER') {
    const scoredPlayers = calculateFinalScores();
    const winner = scoredPlayers[0];

    return (
      <div className="h-screen overflow-hidden flex items-center justify-center p-4" style={{ backgroundImage: 'radial-gradient(ellipse at center, #92400e, #451a03)' }}>
        <div className="bg-[#fdfbf7] p-8 rounded-xl shadow-2xl max-w-3xl w-full border-[6px] border-amber-900 text-stone-800 max-h-full overflow-y-auto">
          <div className="flex justify-center mb-4"><Trophy size={64} className="text-yellow-500 drop-shadow-md" /></div>
          <h1 className="text-4xl font-black text-center mb-2 text-amber-900 uppercase tracking-widest">Final Scores</h1>
          <h2 className="text-2xl text-center mb-8 font-bold text-stone-600">
            {winner.name} claims the sky!
          </h2>

          <div className="overflow-x-auto bg-stone-50 rounded-lg border-2 border-stone-200 p-4 shadow-inner">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-stone-300 text-stone-500 uppercase text-xs font-bold">
                  <th className="py-2 px-4">Player</th>
                  <th className="py-2 px-4 text-center">Sky Rewards</th>
                  <th className="py-2 px-4 text-center">Kai Po Che (x3)</th>
                  <th className="py-2 px-4 text-center">Loot Sets</th>
                  <th className="py-2 px-4 text-center">Summit/Alt</th>
                  <th className="py-2 px-4 text-right font-black text-amber-700 text-base">Total</th>
                </tr>
              </thead>
              <tbody>
                {scoredPlayers.map((p, i) => (
                  <tr key={p.id} className="border-b border-stone-200 hover:bg-white transition-colors">
                    <td className="py-3 px-4 font-bold flex items-center gap-2" style={{ color: COLORS[p.color] }}>
                      {i === 0 && <Crown className="text-yellow-500" size={16}/>} {p.name}
                    </td>
                    <td className="py-3 px-4 text-center font-medium text-stone-700">{p.skyPts}</td>
                    <td className="py-3 px-4 text-center font-medium text-stone-700">{p.kcPts}</td>
                    <td className="py-3 px-4 text-center font-medium text-stone-700">{p.setPts}</td>
                    <td className="py-3 px-4 text-center font-medium text-stone-700">{p.summitBonus || 0} + {p.altPts}</td>
                    <td className="py-3 px-4 text-right font-black text-2xl text-amber-800">{p.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button 
            onClick={() => setGameState('SETUP')}
            className="mt-8 w-full bg-stone-800 hover:bg-stone-700 text-white font-bold py-4 px-4 rounded-lg shadow-[0_4px_0_rgb(68,64,60)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(68,64,60)] transition-all uppercase tracking-wider"
          >
            Pack Up Game
          </button>
        </div>
      </div>
    );
  }

  // --- GAME ARENA (TABLETOP VIEW) ---
  const humanPlayers = players.filter(p => !p.isBot);
  const activeHuman = players.find(p => p.id === activeHumanId) || humanPlayers[0]; 

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col font-sans relative" style={{ backgroundImage: 'radial-gradient(ellipse at center, #b45309, #92400e, #451a03)' }}>
      
      {/* Table Top Context Info (Supply / Round) - Top Center */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex gap-6 z-40 pointer-events-none">
        {/* Round Counter Deck */}
        <div className="relative pointer-events-auto">
          <div className="absolute -bottom-1 -right-1 w-16 h-20 bg-stone-300 rounded border border-stone-400 rotate-6 shadow-md"></div>
          <div className="absolute -bottom-0.5 -right-0.5 w-16 h-20 bg-stone-200 rounded border border-stone-400 rotate-2 shadow-sm"></div>
          <div className="w-16 h-20 bg-[#fdfbf7] rounded border-2 border-stone-400 shadow-md relative flex flex-col items-center justify-center">
             <span className="text-[10px] font-bold text-stone-500 uppercase tracking-widest absolute top-1">Round</span>
             <span className="text-3xl font-black text-amber-700">{round}</span>
             <span className="text-[8px] font-bold text-stone-400 absolute bottom-1">{finalRoundsLeft !== null ? `FINAL ${finalRoundsLeft}` : 'OF 15'}</span>
          </div>
        </div>

        {/* Manja Supply Area */}
        <div className="bg-amber-900/60 backdrop-blur-sm p-3 rounded-xl border-2 border-amber-900/80 shadow-inner flex flex-col items-center justify-center pointer-events-auto">
           <span className="text-xs font-bold text-amber-200/70 uppercase mb-1 drop-shadow-md">Manja Supply</span>
           <div className="flex gap-1">
             {[...Array(Math.min(manjaSupply, 5))].map((_, i) => (
                <div key={i} className={`transform ${i%2===0 ? 'rotate-12' : '-rotate-12'} -ml-2 first:ml-0`}>
                  <Token color="#f97316" icon={Disc} size={8} />
                </div>
             ))}
             {manjaSupply > 5 && <span className="text-white font-bold ml-2 self-center">+{manjaSupply - 5}</span>}
             {manjaSupply === 0 && <span className="text-amber-500 font-bold self-center">Empty</span>}
           </div>
        </div>
      </div>

      {/* Main Middle Row */}
      <div className="flex-1 flex min-h-0 w-full relative z-10 pt-8">
        
        {/* Left Column: Opponents & Phantom vertically stacked */}
        <div className="w-64 p-4 flex flex-col items-center gap-4 overflow-y-auto no-scrollbar shrink-0 pb-10" style={{ scrollbarWidth: 'none' }}>
          {players.filter(p => p.id !== activeHuman?.id).map((p) => (
            <div key={p.id} className="bg-stone-200 rounded-lg p-3 shadow-[0_8px_15px_rgba(0,0,0,0.5)] border-t-[6px] border-stone-400 border-x-2 border-b-2 relative w-full shrink-0 transform transition-all" style={{ borderTopColor: COLORS[p.color] }}>
              
              <div className="flex justify-between items-start mb-2 border-b-2 border-stone-300 pb-1">
                <span className="font-black drop-shadow-sm text-sm" style={{ color: COLORS[p.color] }}>{p.name}</span>
                <div className="bg-stone-800 text-stone-200 text-[10px] px-2 py-0.5 rounded shadow-inner font-bold uppercase tracking-wider">Spc {p.position}</div>
              </div>

              <div className="flex justify-between items-center mb-2">
                {/* Compact Hand representation */}
                <div className="flex flex-col items-center">
                   <div className="relative w-8 h-10 bg-indigo-900 rounded border border-indigo-950 shadow-sm flex items-center justify-center">
                      <Origami className="text-indigo-800/50 absolute" size={16} />
                      <span className="text-white text-xs font-bold z-10">{p.hand.length}</span>
                   </div>
                   <span className="text-[9px] font-bold text-stone-500 uppercase mt-1">Cards</span>
                </div>
                
                {/* Tokens Area */}
                <div className="flex flex-col items-end gap-1.5">
                   <div className="flex items-center justify-end gap-2 w-full">
                     <span className="text-[9px] font-bold text-stone-500 uppercase tracking-widest">Manja</span>
                     <div className="flex items-center gap-1 w-8 justify-end">
                       <span className="text-xs font-bold text-stone-700">{p.manja}</span>
                       <Token color="#f97316" size={4} />
                     </div>
                   </div>
                   <div className="flex items-center justify-end gap-2 w-full">
                     <span className="text-[9px] font-bold text-stone-500 uppercase tracking-widest">Kai Po Che</span>
                     <div className="flex items-center gap-1 w-8 justify-end">
                       <span className="text-xs font-bold text-stone-700">{p.kpc}</span>
                       <Token color="#ef4444" icon={Diamond} size={4} />
                     </div>
                   </div>
                   <div className="flex items-center justify-end gap-2 w-full">
                     <span className="text-[9px] font-bold text-stone-500 uppercase tracking-widest">Sky Pts</span>
                     <div className="flex items-center gap-1 w-8 justify-end">
                       <span className="text-xs font-bold text-stone-700">{p.skyRewards.reduce((a,b)=>a+b,0)}</span>
                       <Token color="#eab308" icon={Star} size={4} />
                     </div>
                   </div>
                </div>
              </div>

              {/* Looted Kites */}
              {p.fallenKites.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2 p-1 bg-stone-300 rounded shadow-inner min-h-[24px]">
                  {p.fallenKites.map((color, i) => (
                    <div key={i} className="w-3 h-3 rounded-sm shadow-sm" style={{ backgroundColor: color }}></div>
                  ))}
                </div>
              )}

              {/* Action State Marker */}
              <div className="flex justify-center mt-2 border-t border-stone-300 pt-2">
                 {phase === 'REVEAL' || phase === 'RESOLVE' ? (
                   actions[p.id]?.type === 'REEL' ? (
                      <div className="bg-blue-200 text-blue-900 text-xs font-bold px-3 py-1 rounded shadow-md border-2 border-blue-400">REELED</div>
                   ) : actions[p.id] ? (
                      <div className="bg-white text-stone-900 text-xs font-black px-3 py-1 rounded shadow-md border-2 border-stone-400 flex gap-1 items-center">
                         {actions[p.id].card} {actions[p.id].manja && <Disc size={10} className="text-orange-500"/>}
                      </div>
                   ) : null
                 ) : (
                   <div className={`text-[10px] font-bold px-2 py-0.5 rounded shadow border border-stone-400 ${actions[p.id] ? 'bg-green-200 text-green-900' : 'bg-stone-300 text-stone-500'}`}>
                     {actions[p.id] ? 'READY' : 'THINKING'}
                   </div>
                 )}
              </div>
            </div>
          ))}
          
          {/* Phantom Deck */}
          {players.length === 2 && (
             <div className="bg-indigo-950/80 rounded-lg p-3 shadow-[0_8px_15px_rgba(0,0,0,0.6)] border-2 border-indigo-500 border-dashed relative w-full text-indigo-100 shrink-0 mt-2">
                <div className="font-bold border-b border-indigo-800 pb-1 mb-2 text-sm text-center">👻 Phantom</div>
                <div className="flex justify-between items-center h-16">
                   <div className="text-center">
                     <div className="w-8 h-12 bg-indigo-900 rounded border border-indigo-700 shadow-md mx-auto flex items-center justify-center text-xs font-bold">{phantomDeck.length}</div>
                     <div className="text-[9px] mt-1 text-indigo-300 uppercase">Deck</div>
                   </div>
                   <div className="text-center">
                     <div className="w-8 h-12 bg-white/10 rounded border border-indigo-700/50 border-dashed mx-auto flex items-center justify-center text-xs font-bold">{phantomDiscard.length}</div>
                     <div className="text-[9px] mt-1 text-indigo-300 uppercase">Discard</div>
                   </div>
                </div>
                {(phase === 'REVEAL' || phase === 'RESOLVE') && phantomAction && (
                  <div className="mt-2 flex justify-center">
                    <div className="bg-white text-stone-900 text-xs font-black px-3 py-1 rounded shadow-md border-2 border-indigo-500">
                      Played {phantomAction.card}
                    </div>
                  </div>
                )}
             </div>
          )}
        </div>

        {/* Center Column: Table Events / Clashes */}
        <div className="flex-1 relative flex justify-center items-center p-4">
          
          {/* Tabletop Sky Rewards Stack */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex gap-8 items-end bg-stone-200/40 p-6 rounded-xl border border-stone-300/50 backdrop-blur-sm z-0 pointer-events-none">
             <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold text-stone-600 uppercase mb-2 tracking-widest drop-shadow-sm">Current Reward</span>
                {currentReward ? <RewardTile value={currentReward} size={14} /> : <div className="w-14 h-14 border-2 border-dashed border-stone-400 rounded-md"></div>}
             </div>
             <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold text-stone-600 uppercase mb-2 tracking-widest drop-shadow-sm">Upcoming Stack</span>
                <div className="relative w-14 h-14">
                   {skyRewards.length > 0 ? skyRewards.map((_, i) => (
                      <div key={i} className="absolute w-14 h-14 bg-yellow-100 border-[2px] border-yellow-700/60 rounded-md shadow-[1px_1px_2px_rgba(0,0,0,0.3)]" style={{ top: -i * 1.5, left: i * 1.5 }}>
                         <div className="absolute inset-0 flex items-center justify-center"><Star size={16} className="text-yellow-600/30"/></div>
                      </div>
                   )) : <div className="w-14 h-14 border-2 border-dashed border-stone-400 rounded-md flex items-center justify-center text-[10px] text-stone-500 font-bold uppercase">Empty</div>}
                </div>
             </div>
          </div>

          {(phase === 'STAKES' || phase === 'REVEAL' || phase === 'RESOLVE') && (
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 flex flex-col items-center w-full max-w-md">
                {phase === 'STAKES' && (
                  <div className="bg-[#fdfbf7] p-6 rounded-xl shadow-[0_20px_40px_rgba(0,0,0,0.7)] border-[4px] border-stone-300 text-center w-72 sm:w-80 transform rotate-[-1deg] transition-transform mx-auto">
                    <h2 className="font-black text-stone-500 uppercase tracking-widest text-sm mb-4 border-b-2 border-stone-200 pb-2">New Stake</h2>
                    <div className="flex justify-center mb-6">
                      <RewardTile value={currentReward} size={20} />
                    </div>
                    <button onClick={() => setPhase('COMMIT')} className="w-full bg-amber-600 hover:bg-amber-500 text-white font-black py-3 rounded shadow-[0_4px_0_rgb(180,83,9)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(180,83,9)] uppercase tracking-wide">
                      Accept & Play
                    </button>
                  </div>
                )}

                {(phase === 'REVEAL' || phase === 'RESOLVE') && (
                  <div className="bg-[#fdfbf7] p-5 rounded-xl shadow-[0_15px_30px_rgba(0,0,0,0.6)] border-[4px] border-stone-300 w-80 sm:w-96 transform rotate-[1deg] max-h-[60vh] flex flex-col mx-auto">
                    <h2 className="font-black text-stone-800 uppercase tracking-widest text-sm mb-3 border-b-2 border-stone-200 pb-2">The Clash</h2>
                    
                    {phase === 'REVEAL' ? (
                      <div className="text-center py-4">
                        <p className="mb-6 font-medium text-stone-600">Strings have crossed. Resolve the tension!</p>
                        <button onClick={resolveClash} className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-3 rounded shadow-[0_4px_0_rgb(153,27,27)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(153,27,27)] uppercase tracking-wide">
                          Cut Kites!
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex-1 overflow-y-auto space-y-2 pr-2 mb-4 text-sm font-medium text-stone-700 min-h-[100px]">
                          {clashLogs.map((log, i) => (
                            <div key={i} className="flex gap-2 items-start bg-stone-100 p-2 rounded border border-stone-200">
                              <Origami className="text-amber-500 shrink-0" size={16} /> <span>{log}</span>
                            </div>
                          ))}
                        </div>
                        <button onClick={nextRound} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded shadow-[0_4px_0_rgb(55,48,163)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(55,48,163)] uppercase tracking-wide shrink-0">
                          Next Round
                        </button>
                      </>
                    )}
                  </div>
                )}
             </div>
          )}
        </div>

        {/* Right Column: Sky Board */}
        <div className="w-48 sm:w-56 p-4 flex justify-center items-center shrink-0">
          <div className="bg-gradient-to-t from-sky-200 to-blue-500 rounded-2xl border-[12px] border-[#e5e5f7] shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative flex flex-col-reverse justify-between py-4 px-2 sm:px-4 w-full h-full max-h-[80vh]"
               style={{ backgroundImage: 'linear-gradient(to top, #bae6fd, #3b82f6)' }}>
              
              {/* The Spaces */}
              {[...Array(16)].map((_, i) => {
                 const isMilestone = i === 5 || i === 10;
                 const isSummit = i === 15;
                 return (
                   <div key={i} className="w-full flex-1 border-t-2 border-white/30 relative flex items-center justify-center first:border-0 min-h-[1.5rem]">
                     
                     <span className="absolute left-0 sm:left-1 text-[10px] font-black text-white/70">{i}</span>
                     {isMilestone && <div className="absolute right-0 sm:right-1 text-[8px] sm:text-[10px] font-black text-orange-300 drop-shadow flex items-center"><Disc size={8} className="mr-0.5"/> Manja</div>}
                     {isSummit && <div className="absolute right-0 sm:right-1 text-[8px] sm:text-[10px] font-black text-yellow-300 drop-shadow flex items-center uppercase"><Crown size={8} className="mr-0.5"/> Summit</div>}
                     
                     {/* Cloud graphics */}
                     {i % 4 === 2 && <div className="absolute w-8 sm:w-12 h-3 bg-white/20 rounded-full blur-sm -rotate-3 pointer-events-none"></div>}

                     {/* Player Tokens */}
                     <div className="absolute flex flex-wrap justify-center items-center gap-0.5 sm:gap-1 w-[150%] z-20 pointer-events-none">
                       {players.filter(p => p.position === i || (i === 15 && p.position > 15)).map(p => (
                         <Token key={p.id} color={COLORS[p.color]} icon={Origami} size={5} />
                       ))}
                     </div>
                   </div>
                 )
              })}
          </div>
        </div>
      </div>

      {/* Bottom Area: Active Player's Mat & Hand */}
      {activeHuman && (
        <div className="w-full bg-[#fdfbf7] border-t-[8px] border-amber-900 shadow-[0_-10px_30px_rgba(0,0,0,0.6)] z-20 p-2 sm:p-4 shrink-0 relative"
             style={{ backgroundImage: 'radial-gradient(#e5e7eb 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
          
          {/* Player Tabs for Pass-and-Play */}
          {humanPlayers.length > 1 && phase !== 'COMMIT' && (
            <div className="absolute -top-9 left-8 flex gap-2">
              {humanPlayers.map(p => (
                <button 
                  key={p.id}
                  onClick={() => setActiveHumanId(p.id)}
                  className={`px-4 py-2 rounded-t-lg font-black text-xs uppercase shadow-sm transition-colors ${activeHumanId === p.id ? 'bg-[#fdfbf7] text-stone-800 h-10' : 'bg-stone-400 text-stone-700 hover:bg-stone-300 h-8 mt-2'}`}
                  style={{ borderTop: `4px solid ${COLORS[p.color]}` }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          <div className="max-w-6xl mx-auto flex flex-row gap-4 items-center h-full">
            
            {/* Left side: Player Identity, Stats & Discard */}
            <div className="w-1/3 flex flex-col gap-2 shrink-0">
              
              <div className="flex gap-2">
                <div className="bg-stone-200 p-2 rounded-lg border-2 border-stone-300 shadow-sm flex items-center gap-2 flex-1">
                   <Token color={COLORS[activeHuman.color]} icon={Origami} size={8} />
                   <div>
                     <div className="font-black text-stone-800 text-sm">{activeHuman.name}</div>
                     <div className="text-[10px] font-bold text-stone-500 uppercase">Space {activeHuman.position}</div>
                   </div>
                </div>

                <div className="bg-stone-200 p-2 rounded-lg border-2 border-stone-300 shadow-sm flex items-center justify-around gap-4 shrink-0 px-4">
                   <div className="text-center">
                     <div className="text-[9px] font-bold text-stone-500 uppercase tracking-widest mb-0.5">Kai Po Che</div>
                     <div className="font-black text-sm text-red-600 flex justify-center items-center gap-1.5"><Diamond size={12}/>{activeHuman.kpc}</div>
                   </div>
                   <div className="w-px h-8 bg-stone-300"></div>
                   <div className="text-center">
                     <div className="text-[9px] font-bold text-stone-500 uppercase tracking-widest mb-0.5">Sky Pts</div>
                     <div className="font-black text-sm text-yellow-600 flex justify-center items-center gap-1.5"><Star size={12}/>{activeHuman.skyRewards.reduce((a,b)=>a+b,0)}</div>
                   </div>
                </div>
              </div>

              <div className="flex gap-2">
                {/* Loot */}
                <div className="bg-stone-200 p-1.5 rounded-lg border-2 border-stone-300 shadow-sm flex-1 min-w-[100px]">
                  <div className="text-[9px] font-bold text-stone-500 uppercase mb-0.5">Loot Sets</div>
                  <div className="flex flex-wrap gap-1">
                    {activeHuman.fallenKites.length === 0 ? <span className="text-[10px] text-stone-400">None</span> :
                      activeHuman.fallenKites.map((color, i) => (
                        <div key={i} className="w-3 h-3 rounded shadow-sm border border-black/20" style={{ backgroundColor: color }}></div>
                      ))
                    }
                  </div>
                </div>
                
                {/* Available Manja */}
                <div className="bg-stone-200 p-1.5 rounded-lg border-2 border-stone-300 shadow-sm flex flex-col justify-center items-center shrink-0 w-24">
                   <span className="text-[9px] font-bold text-stone-600 uppercase mb-0.5">Manja</span>
                   <div className="flex gap-0.5">
                     {activeHuman.manja === 0 ? <span className="text-[10px] text-stone-400 font-bold">0</span> :
                      [...Array(Math.min(activeHuman.manja, 3))].map((_, i) => <Token key={i} color="#f97316" icon={Disc} size={4} />)
                     }
                     {activeHuman.manja > 3 && <span className="text-[10px] text-stone-700 font-bold">+{activeHuman.manja - 3}</span>}
                   </div>
                </div>
              </div>
            </div>

            {/* Middle: Hand Cards & Actions */}
            <div className="flex-1 flex flex-col justify-center relative border-l-2 border-stone-300 pl-4">
                {showPassScreen ? (
                  <div className="flex flex-col items-center justify-center h-24 bg-stone-100/50 rounded-xl border border-dashed border-stone-300 gap-2">
                     <span className="font-black text-lg text-stone-700">Pass device to {activeHuman.name}</span>
                     <button 
                       onClick={() => setShowPassScreen(false)}
                       className="bg-amber-600 hover:bg-amber-500 text-white font-black py-2 px-6 rounded-lg shadow-[0_4px_0_rgb(180,83,9)] hover:translate-y-0.5 hover:shadow-[0_2px_0_rgb(180,83,9)] uppercase tracking-wide text-xs transition-transform"
                     >
                       I'm Ready
                     </button>
                  </div>
                ) : phase === 'COMMIT' && !actions[activeHuman.id] ? (
                  <div className="flex items-center gap-2 justify-between">
                    
                    <div className="flex justify-center sm:gap-2 flex-wrap sm:flex-nowrap">
                      {activeHuman.hand.sort((a,b)=>a-b).map((card, i) => (
                        <div key={card} className="relative group transition-transform duration-200 cursor-pointer z-10 hover:z-20 hover:-translate-y-2">
                           <Card value={card} style={{ width: '4.5rem' }} className="shadow-[0_4px_10px_rgba(0,0,0,0.3)] group-hover:shadow-[0_10px_20px_rgba(0,0,0,0.4)]" />
                           
                           {/* Action overlay on hover */}
                           <div className="absolute inset-0 z-30 opacity-0 group-hover:opacity-100 transition-opacity bg-stone-900/80 backdrop-blur-[2px] rounded-lg p-1.5 flex flex-col items-center justify-center gap-1 pointer-events-none group-hover:pointer-events-auto border-2 border-stone-700/50">
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleCommit(activeHuman.id, 'FLY', card, false); }}
                                className="w-full bg-sky-600 hover:bg-sky-500 text-[10px] font-bold py-1.5 rounded uppercase shadow-inner text-white transition-colors"
                              >FLY</button>
                              <button 
                                disabled={activeHuman.manja <= 0}
                                onClick={(e) => { e.stopPropagation(); handleCommit(activeHuman.id, 'FLY', card, true); }}
                                className={`w-full text-[10px] font-bold py-1.5 rounded uppercase flex items-center justify-center gap-1 shadow-inner text-white transition-colors ${activeHuman.manja > 0 ? 'bg-orange-600 hover:bg-orange-500' : 'bg-stone-600 opacity-50 cursor-not-allowed'}`}
                              ><Disc size={10}/> CUT</button>
                           </div>
                        </div>
                      ))}
                    </div>

                    <button 
                      disabled={activeHuman.hand.length > 3}
                      onClick={() => handleCommit(activeHuman.id, 'REEL')}
                      className={`h-16 px-4 rounded-lg font-black uppercase text-xs tracking-wide border-2 transition-all flex flex-col items-center justify-center gap-1 shadow-sm shrink-0 ${
                        activeHuman.hand.length <= 3 
                          ? 'bg-stone-200 border-stone-400 text-stone-800 hover:bg-stone-300 hover:-translate-y-0.5 hover:shadow-md' 
                          : 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      <RefreshCw size={14} /> Reel In
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-center items-center h-20 bg-stone-100/50 rounded-xl border border-dashed border-stone-300">
                     {phase === 'COMMIT' ? (
                        <div className="flex items-center gap-2 text-stone-500">
                          <Check className="text-green-500" size={20} />
                          <span className="font-bold text-sm">Action Locked</span>
                        </div>
                     ) : (
                        <span className="font-bold text-sm text-stone-500">Watching the Sky...</span>
                     )}
                  </div>
                )}
            </div>

            {/* Right: Discard Pile Container */}
            <div className="w-24 shrink-0 flex flex-col items-center justify-center border-l-2 border-stone-300 pl-2">
                <span className="text-[9px] font-bold text-stone-400 uppercase mb-1">Discard Pile</span>
                <div className="relative w-14 h-20 flex justify-center items-center">
                  {activeHuman.discard.length === 0 ? (
                    <div className="w-full h-full border-2 border-dashed border-stone-300 rounded flex items-center justify-center text-stone-400 text-[9px] font-bold bg-stone-100/50">Empty</div>
                  ) : (
                    activeHuman.discard.map((c, i) => (
                       <div key={i} className="absolute top-0" style={{ transform: `translateX(${(i%2)*2}px) rotate(${(i%3 - 1) * 4}deg)` }}>
                         <Card value={c} style={{ width: '3.5rem' }} className="shadow-sm" />
                       </div>
                    ))
                  )}
                  {activeHuman.discardManja > 0 && (
                     <div className="absolute -right-2 -bottom-2 bg-stone-200 p-0.5 rounded-full border border-stone-300 shadow flex items-center gap-0.5 font-bold text-[10px] text-orange-600 z-10">
                       <Disc size={10}/> x{activeHuman.discardManja}
                     </div>
                  )}
                </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}