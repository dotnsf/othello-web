// オセロ (Reversi) - Vanilla JS
// 黒: 1, 白: -1, 空: 0

const SIZE = 8;
const BLACK = 1;
const WHITE = -1;

const DIRS = [
  [-1,-1],[-1,0],[-1,1],
  [0,-1],        [0,1],
  [1,-1],[1,0],[1,1],
];

const elBoard = document.getElementById('board');
const elStatus = document.getElementById('status');
const elScore = document.getElementById('score');
const elNote = document.getElementById('note');

const btnNew = document.getElementById('btnNew');
const btnUndo = document.getElementById('btnUndo');
const toggleHints = document.getElementById('toggleHints');
const toggleCPU = document.getElementById('toggleCPU');
const selectAI = document.getElementById('selectAI');

let board = makeEmpty();
let turn = BLACK;
let history = []; // {board, turn, lastMove}
let lastMove = null;
let cpuEnabled = false; // 白がCPU

function makeEmpty(){
  return Array.from({length: SIZE}, () => Array(SIZE).fill(0));
}

function cloneBoard(b){
  return b.map(row => row.slice());
}

function inBounds(r,c){
  return r>=0 && r<SIZE && c>=0 && c<SIZE;
}

function opponent(color){
  return -color;
}

function initGame(){
  board = makeEmpty();
  // 初期配置
  const mid = SIZE/2;
  board[mid-1][mid-1] = WHITE;
  board[mid][mid] = WHITE;
  board[mid-1][mid] = BLACK;
  board[mid][mid-1] = BLACK;

  turn = BLACK;
  history = [];
  lastMove = null;
  cpuEnabled = toggleCPU.checked;
  selectAI.disabled = !cpuEnabled;
  saveHistory();
  render();
  maybeAutoPassOrEnd();
}

function saveHistory(){
  history.push({
    board: cloneBoard(board),
    turn,
    lastMove
  });
  btnUndo.disabled = history.length <= 1;
}

function undo(){
  if(history.length <= 1) return;
  history.pop();
  const prev = history[history.length-1];
  board = cloneBoard(prev.board);
  turn = prev.turn;
  lastMove = prev.lastMove;
  render();
}

function flipsForMove(b, r, c, color){
  if(b[r][c] !== 0) return [];
  let flips = [];
  for(const [dr,dc] of DIRS){
    let rr = r + dr, cc = c + dc;
    let line = [];
    while(inBounds(rr,cc) && b[rr][cc] === opponent(color)){
      line.push([rr,cc]);
      rr += dr; cc += dc;
    }
    if(line.length>0 && inBounds(rr,cc) && b[rr][cc] === color){
      flips = flips.concat(line);
    }
  }
  return flips;
}

function legalMoves(b, color){
  const moves = [];
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      const flips = flipsForMove(b,r,c,color);
      if(flips.length>0) moves.push({r,c,flips});
    }
  }
  return moves;
}

function applyMove(r,c){
  const flips = flipsForMove(board,r,c,turn);
  if(flips.length === 0) return;

  // 盤面を更新
  board[r][c] = turn;
  for(const [rr,cc] of flips){
    board[rr][cc] = turn;
  }

  lastMove = {r,c};
  // 手番交代
  turn = opponent(turn);
  saveHistory();
  render();

  // 自動パス/終了判定
  maybeAutoPassOrEnd();
  // CPU
  maybeCPUMove();
}

function countDisks(b){
  let black=0, white=0;
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      if(b[r][c]===BLACK) black++;
      else if(b[r][c]===WHITE) white++;
    }
  }
  return {black, white, empty: SIZE*SIZE-black-white};
}

function render(){
  // 盤面DOM
  elBoard.innerHTML = '';
  const moves = toggleHints.checked ? legalMoves(board, turn) : [];
  const hintSet = new Set(moves.map(m => `${m.r},${m.c}`));

  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.setAttribute('role','gridcell');
      cell.dataset.r = r;
      cell.dataset.c = c;

      if(lastMove && lastMove.r === r && lastMove.c === c){
        cell.classList.add('last-move');
      }

      const v = board[r][c];
      if(v !== 0){
        const disk = document.createElement('div');
        disk.className = 'disk ' + (v===BLACK ? 'black' : 'white');
        cell.appendChild(disk);
      } else if(hintSet.has(`${r},${c}`)){
        const hint = document.createElement('div');
        hint.className = 'hint';
        cell.appendChild(hint);
      }

      cell.addEventListener('click', () => {
        // CPUが動く番はクリック無効
        if(cpuEnabled && turn === WHITE) return;
        applyMove(r,c);
      });

      elBoard.appendChild(cell);
    }
  }

  // ステータス
  const {black, white, empty} = countDisks(board);
  const t = (turn===BLACK) ? '黒' : '白';
  elStatus.textContent = `手番: ${t}`;
  elScore.textContent = `黒 ${black}  -  白 ${white}   (空き ${empty})`;

  // メモ
  const lm = legalMoves(board, turn);
  if(lm.length===0){
    const om = legalMoves(board, opponent(turn));
    if(om.length===0){
      const winner = black===white ? '引き分け' : (black>white ? '黒の勝ち' : '白の勝ち');
      elNote.textContent = `ゲーム終了: ${winner}`;
    } else {
      elNote.textContent = `手番(${t})は置ける場所がないためパスになります（自動）。`;
    }
  } else {
    elNote.textContent = toggleHints.checked ? `置ける場所: ${lm.length} 箇所` : '置ける場所の表示はオフです。';
  }
}

function maybeAutoPassOrEnd(){
  const lm = legalMoves(board, turn);
  if(lm.length>0) return;
  const om = legalMoves(board, opponent(turn));
  if(om.length===0){
    // 終了
    render();
    return;
  }
  // パス
  turn = opponent(turn);
  saveHistory();
  render();
}

// --- CPU (白) ---
const WEIGHTS = [
  [120,-20, 20,  5,  5, 20,-20,120],
  [-20,-40, -5, -5, -5, -5,-40,-20],
  [ 20, -5, 15,  3,  3, 15, -5, 20],
  [  5, -5,  3,  3,  3,  3, -5,  5],
  [  5, -5,  3,  3,  3,  3, -5,  5],
  [ 20, -5, 15,  3,  3, 15, -5, 20],
  [-20,-40, -5, -5, -5, -5,-40,-20],
  [120,-20, 20,  5,  5, 20,-20,120],
];

function scorePositional(b, color){
  // color目線で評価
  let s=0;
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      if(b[r][c]===color) s += WEIGHTS[r][c];
      else if(b[r][c]===opponent(color)) s -= WEIGHTS[r][c];
    }
  }
  return s;
}

function chooseMoveCPU(){
  const moves = legalMoves(board, WHITE);
  if(moves.length===0) return null;
  const mode = selectAI.value;

  let best = null;
  let bestScore = -Infinity;
  for(const m of moves){
    if(mode==='greedy'){
      const s = m.flips.length;
      if(s>bestScore){ bestScore=s; best=m; }
    } else {
      // positional: 1手先だけ評価（軽量）
      const b2 = cloneBoard(board);
      b2[m.r][m.c] = WHITE;
      for(const [rr,cc] of m.flips) b2[rr][cc] = WHITE;
      const s = scorePositional(b2, WHITE) + m.flips.length*2;
      if(s>bestScore){ bestScore=s; best=m; }
    }
  }
  return best;
}

function maybeCPUMove(){
  if(!cpuEnabled) return;
  if(turn !== WHITE) return;

  // 置けないならパス/終了処理
  maybeAutoPassOrEnd();
  if(turn !== WHITE) return;

  // 少し待ってから打つ（演出）
  const m = chooseMoveCPU();
  if(!m) return;
  setTimeout(() => {
    applyMove(m.r, m.c);
  }, 250);
}

// --- UI wiring ---
btnNew.addEventListener('click', initGame);
btnUndo.addEventListener('click', undo);

toggleHints.addEventListener('change', render);

toggleCPU.addEventListener('change', () => {
  cpuEnabled = toggleCPU.checked;
  selectAI.disabled = !cpuEnabled;
  render();
  maybeCPUMove();
});

selectAI.addEventListener('change', () => {
  render();
  maybeCPUMove();
});

// start
initGame();
