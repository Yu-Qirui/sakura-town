function openingBoard(mode){
  return mode==='swap'?
    new Puzzle.Game({mode,seed:85,start:[{i:27,s:'prism'},{i:28,s:'row'}]}):
    new Puzzle.Game({mode,seed:947,start:[{i:35,s:'bomb'},{i:36,s:'col'}]});
}
