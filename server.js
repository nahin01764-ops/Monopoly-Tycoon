const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();

const COLORS = ["#ef4444","#3b82f6","#22c55e","#f59e0b"];

const SPACES = [
  {type:"start", name:"START"},
  {type:"property", name:"Maple Street", price:60, rent:[2,10,30,90,160,250], house:50, group:"brown"},
  {type:"community", name:"Community Chest"},
  {type:"property", name:"Oak Avenue", price:60, rent:[4,20,60,180,320,450], house:50, group:"brown"},
  {type:"tax", name:"Income Tax", amount:200},
  {type:"railroad", name:"Central Station", price:200, rent:[25,50,100,200]},
  {type:"property", name:"River Road", price:100, rent:[6,30,90,270,400,550], house:50, group:"lightblue"},
  {type:"chance", name:"Chance"},
  {type:"property", name:"Lake Drive", price:100, rent:[6,30,90,270,400,550], house:50, group:"lightblue"},
  {type:"property", name:"Pine Street", price:120, rent:[8,40,100,300,450,600], house:50, group:"lightblue"},
  {type:"jail", name:"Jail / Just Visiting"},
  {type:"property", name:"Market Street", price:140, rent:[10,50,150,450,625,750], house:100, group:"pink"},
  {type:"utility", name:"Electric Works", price:150},
  {type:"property", name:"Sunset Avenue", price:140, rent:[10,50,150,450,625,750], house:100, group:"pink"},
  {type:"property", name:"Garden Lane", price:160, rent:[12,60,180,500,700,900], house:100, group:"pink"},
  {type:"railroad", name:"East Station", price:200, rent:[25,50,100,200]},
  {type:"property", name:"Harbor Road", price:180, rent:[14,70,200,550,750,950], house:100, group:"orange"},
  {type:"community", name:"Community Chest"},
  {type:"property", name:"Cedar Avenue", price:180, rent:[14,70,200,550,750,950], house:100, group:"orange"},
  {type:"property", name:"Royal Street", price:200, rent:[16,80,220,600,800,1000], house:100, group:"orange"},
  {type:"free", name:"Free Parking"},
  {type:"property", name:"Pearl Street", price:220, rent:[18,90,250,700,875,1050], house:150, group:"red"},
  {type:"chance", name:"Chance"},
  {type:"property", name:"Liberty Avenue", price:220, rent:[18,90,250,700,875,1050], house:150, group:"red"},
  {type:"property", name:"Grand Avenue", price:240, rent:[20,100,300,750,925,1100], house:150, group:"red"},
  {type:"railroad", name:"West Station", price:200, rent:[25,50,100,200]},
  {type:"property", name:"Hill Road", price:260, rent:[22,110,330,800,975,1150], house:150, group:"yellow"},
  {type:"property", name:"Metro Avenue", price:260, rent:[22,110,330,800,975,1150], house:150, group:"yellow"},
  {type:"utility", name:"Water Works", price:150},
  {type:"property", name:"Capital Street", price:280, rent:[24,120,360,850,1025,1200], house:150, group:"yellow"},
  {type:"gotojail", name:"GO TO JAIL"},
  {type:"property", name:"Skyline Drive", price:300, rent:[26,130,390,900,1100,1275], house:200, group:"green"},
  {type:"property", name:"Park Avenue", price:300, rent:[26,130,390,900,1100,1275], house:200, group:"green"},
  {type:"community", name:"Community Chest"},
  {type:"property", name:"Crown Road", price:320, rent:[28,150,450,1000,1200,1400], house:200, group:"green"},
  {type:"railroad", name:"North Station", price:200, rent:[25,50,100,200]},
  {type:"chance", name:"Chance"},
  {type:"property", name:"Royal Plaza", price:350, rent:[35,175,500,1100,1300,1500], house:200, group:"darkblue"},
  {type:"tax", name:"Luxury Tax", amount:100},
  {type:"property", name:"Diamond Avenue", price:400, rent:[50,200,600,1400,1700,2000], house:200, group:"darkblue"}
];

const GROUPS = {
  brown:2, lightblue:3, pink:3, orange:3, red:3, yellow:3, green:3, darkblue:2
};

const CHANCE = [
  {text:"Advance to START. Collect $200.", action:"start"},
  {text:"Bank bonus: collect $100.", action:"money", amount:100},
  {text:"Pay school fee of $50.", action:"money", amount:-50},
  {text:"Move back 3 spaces.", action:"back", amount:3},
  {text:"Go directly to Jail. Do not collect START.", action:"jail"},
  {text:"Repair bill: pay $40.", action:"money", amount:-40}
];

const COMMUNITY = [
  {text:"Bank error in your favor. Collect $200.", action:"money", amount:200},
  {text:"Medical bill. Pay $50.", action:"money", amount:-50},
  {text:"You won a prize. Collect $100.", action:"money", amount:100},
  {text:"Go directly to Jail.", action:"jail"},
  {text:"Birthday gift. Collect $20 from the bank.", action:"money", amount:20},
  {text:"Tax refund. Collect $50.", action:"money", amount:50}
];

function code() {
  let c;
  do c = Math.random().toString(36).slice(2,6).toUpperCase(); while(rooms.has(c));
  return c;
}
function cleanName(n, fallback="Player") {
  return String(n||fallback).replace(/[<>]/g,"").trim().slice(0,18) || fallback;
}
function money(n){ return Math.round(n); }

function newPlayer(id, name, idx) {
  return {id, name:cleanName(name,`Player ${idx+1}`), color:COLORS[idx], money:1500, pos:0,
    properties:[], houses:{}, mortgaged:{}, inJail:false, jailTurns:0, doubles:0, bankrupt:false, connected:true};
}
function newRoom(c) {
  return {code:c, started:false, turn:0, players:[], owner:{}, auction:null, logs:[], winner:null};
}
function roomFor(socket){ return rooms.get(socket.data.room); }
function playerFor(room,id){ return room?.players.find(p=>p.id===id); }

function publicState(room) {
  return {
    code:room.code, started:room.started, turn:room.turn, winner:room.winner,
    auction:room.auction ? {
      space:room.auction.space, currentBid:room.auction.currentBid,
      bidderId:room.auction.bidderId, bidders:room.auction.bidders.map(id=>id)
    }:null,
    players:room.players.map(p=>({
      id:p.id,name:p.name,color:p.color,money:p.money,pos:p.pos,
      properties:p.properties,houses:p.houses,mortgaged:p.mortgaged,
      inJail:p.inJail,jailTurns:p.jailTurns,bankrupt:p.bankrupt,connected:p.connected
    })),
    owner:room.owner
  };
}
function broadcast(room){ io.to(room.code).emit("state",publicState(room)); }
function log(room,text){ room.logs.unshift(text); room.logs=room.logs.slice(0,30); io.to(room.code).emit("log",text); }
function nextActive(room,from) {
  for(let i=1;i<=room.players.length;i++){
    const idx=(from+i)%room.players.length;
    if(!room.players[idx].bankrupt) return idx;
  }
  return from;
}
function activePlayers(room){ return room.players.filter(p=>!p.bankrupt); }
function ownsGroup(room,p,group){
  const indices=SPACES.map((s,i)=>s.group===group?i:-1).filter(i=>i>=0);
  return indices.every(i=>room.owner[i]===p.id);
}
function propertyRent(room, spaceIdx, p, diceTotal){
  const s=SPACES[spaceIdx], ownerId=room.owner[spaceIdx], owner=playerFor(room,ownerId);
  if(!owner || owner.id===p.id || p.mortgaged?.[spaceIdx]) return 0;
  if(s.type==="railroad"){
    const count=SPACES.map((x,i)=>x.type==="railroad"&&room.owner[i]===owner.id).length;
    return s.rent[Math.max(0,count-1)];
  }
  if(s.type==="utility"){
    const count=SPACES.map((x,i)=>x.type==="utility"&&room.owner[i]===owner.id).length;
    return diceTotal*(count===2?10:4);
  }
  const h=p.houses?.[spaceIdx]||0;
  let r=s.rent[h]||s.rent[0];
  if(h===0 && ownsGroup(room,owner,s.group)) r*=2;
  return r;
}
function charge(room, payer, receiver, amount, reason){
  amount=Math.max(0,Math.floor(amount));
  if(!amount) return;
  payer.money-=amount;
  if(receiver) receiver.money+=amount;
  log(room, `${payer.name} paid $${amount}${receiver?` to ${receiver.name}`:" to the bank"} ${reason||""}.`);
  if(payer.money<0) {
    // Automatic bankruptcy if no mortgaging/trading UI was used to save them.
    bankrupt(room,payer,receiver);
  }
}
function bankrupt(room,p,creditor){
  if(p.bankrupt) return;
  p.bankrupt=true;
  if(creditor && creditor.id!==p.id) {
    for(const idx of p.properties) {
      room.owner[idx]=creditor.id;
      creditor.properties.push(idx);
      if(p.houses[idx]) creditor.houses[idx]=p.houses[idx];
      if(p.mortgaged[idx]) creditor.mortgaged[idx]=true;
    }
    p.properties=[];
  } else {
    for(const idx of p.properties) delete room.owner[idx];
    p.properties=[];
  }
  log(room, `${p.name} is bankrupt.`);
  const alive=activePlayers(room);
  if(alive.length===1){ room.winner=alive[0].id; room.started=false; log(room,`${alive[0].name} wins the game!`); }
  else room.turn=nextActive(room,room.players.indexOf(p)-1);
}
function movePlayer(room,p,steps,collect=true){
  const old=p.pos, raw=old+steps;
  p.pos=((raw%SPACES.length)+SPACES.length)%SPACES.length;
  if(collect && steps>0 && raw>=SPACES.length){p.money+=200;log(room,`${p.name} passed START and collected $200.`);}
}
function drawCard(room,p,type){
  const list=type==="chance"?CHANCE:COMMUNITY;
  const c=list[Math.floor(Math.random()*list.length)];
  log(room,`${p.name}: ${c.text}`);
  if(c.action==="money") p.money+=c.amount;
  if(c.action==="start"){ p.pos=0;p.money+=200; }
  if(c.action==="back"){ movePlayer(room,p,-c.amount,false); resolveLanding(room,p,0); }
  if(c.action==="jail"){ p.pos=10;p.inJail=true;p.jailTurns=0; }
}
function resolveLanding(room,p,diceTotal){
  const s=SPACES[p.pos];
  if(s.type==="property"||s.type==="railroad"||s.type==="utility"){
    const owner=room.owner[p.pos];
    if(owner && owner!==p.id){
      const rent=propertyRent(room,p.pos,p,diceTotal);
      charge(room,p,playerFor(room,owner),rent,`for ${s.name}`);
    }
  } else if(s.type==="tax"){
    charge(room,p,null,s.amount,`(${s.name})`);
  } else if(s.type==="chance"||s.type==="community"){
    drawCard(room,p,s.type);
  } else if(s.type==="gotojail"){
    p.pos=10;p.inJail=true;p.jailTurns=0;p.doubles=0;
    log(room,`${p.name} was sent to Jail.`);
  }
}
function resetForRematch(room){
  room.started=false; room.turn=0; room.owner={}; room.auction=null; room.winner=null;
  room.players.forEach((p,i)=>Object.assign(p,{money:1500,pos:0,properties:[],houses:{},mortgaged:{},inJail:false,jailTurns:0,doubles:0,bankrupt:false,connected:true,color:COLORS[i]}));
}

io.on("connection",socket=>{
  socket.on("createRoom",({name},cb)=>{
    const c=code(),room=newRoom(c);rooms.set(c,room);
    socket.join(c);socket.data.room=c;
    room.players.push(newPlayer(socket.id,name,0));
    cb?.({ok:true,code:c});broadcast(room);
  });

  socket.on("joinRoom",({name,code:c},cb)=>{
    c=String(c||"").toUpperCase().trim();const room=rooms.get(c);
    if(!room)return cb?.({ok:false,error:"Room not found."});
    if(room.started)return cb?.({ok:false,error:"Game already started."});
    if(room.players.length>=4)return cb?.({ok:false,error:"Room is full."});
    socket.join(c);socket.data.room=c;
    room.players.push(newPlayer(socket.id,name,room.players.length));
    cb?.({ok:true,code:c});broadcast(room);
  });

  socket.on("startGame",cb=>{
    const room=roomFor(socket);if(!room)return;
    if(room.players.length<2)return cb?.({ok:false,error:"At least 2 players are required."});
    room.started=true;room.turn=0;log(room,"Game started.");broadcast(room);cb?.({ok:true});
  });

  socket.on("roll",cb=>{
    const room=roomFor(socket),p=playerFor(room,socket.id);
    if(!room||!p||!room.started||room.auction)return cb?.({ok:false,error:"Cannot roll now."});
    if(room.players[room.turn]?.id!==p.id)return cb?.({ok:false,error:"It is not your turn."});
    if(p.bankrupt)return cb?.({ok:false,error:"You are bankrupt."});

    if(p.inJail){
      p.jailTurns++;
      const d1=1+Math.floor(Math.random()*6),d2=1+Math.floor(Math.random()*6);
      if(d1===d2){p.inJail=false;p.jailTurns=0;log(room,`${p.name} rolled doubles and escaped Jail.`);}
      else if(p.jailTurns>=3){p.inJail=false;p.jailTurns=0;charge(room,p,null,50,"to leave Jail");}
      else {log(room,`${p.name} failed to leave Jail.`);room.turn=nextActive(room,room.turn);broadcast(room);return cb?.({ok:true,dice:[d1,d2],jail:true});}
    }
    const d1=1+Math.floor(Math.random()*6),d2=1+Math.floor(Math.random()*6),total=d1+d2;
    const doubles=d1===d2;
    p.doubles=doubles?p.doubles+1:0;
    if(p.doubles>=3){p.pos=10;p.inJail=true;p.doubles=0;log(room,`${p.name} rolled three doubles and went to Jail.`);}
    else {movePlayer(room,p,total,true);resolveLanding(room,p,total);}
    if(!p.inJail && doubles && !p.bankrupt){log(room,`${p.name} rolled doubles and plays again.`);}
    else if(!p.bankrupt){room.turn=nextActive(room,room.turn);p.doubles=0;}
    broadcast(room);cb?.({ok:true,dice:[d1,d2]});
  });

  socket.on("buy",cb=>{
    const room=roomFor(socket),p=playerFor(room,socket.id);if(!room||!p)return;
    const idx=p.pos,s=SPACES[idx];
    if(!room.started||room.players[room.turn]?.id!==p.id||room.owner[idx]||!["property","railroad","utility"].includes(s.type))
      return cb?.({ok:false,error:"This property cannot be bought now."});
    if(p.money<s.price)return cb?.({ok:false,error:"Not enough money."});
    p.money-=s.price;p.properties.push(idx);room.owner[idx]=p.id;log(room,`${p.name} bought ${s.name} for $${s.price}.`);broadcast(room);cb?.({ok:true});
  });

  socket.on("auctionStart",({space},cb)=>{
    const room=roomFor(socket),p=playerFor(room,socket.id),idx=Number(space),s=SPACES[idx];
    if(!room||!p||room.players[room.turn]?.id!==p.id||room.owner[idx]||!s.price)return cb?.({ok:false,error:"Invalid auction."});
    room.auction={space:idx,currentBid:0,bidderId:null,bidders:activePlayers(room).map(x=>x.id)};
    log(room,`${p.name} started an auction for ${s.name}.`);
    broadcast(room);cb?.({ok:true});
  });
  socket.on("bid",({amount},cb)=>{
    const room=roomFor(socket),p=playerFor(room,socket.id);
    if(!room?.auction||!p||!room.auction.bidders.includes(p.id))return cb?.({ok:false,error:"No auction available."});
    amount=Math.floor(Number(amount)||0);
    if(amount<=room.auction.currentBid||amount>s.money+100000)return cb?.({ok:false,error:"Invalid bid."});
    if(p.money<amount)return cb?.({ok:false,error:"Not enough money."});
    room.auction.currentBid=amount;room.auction.bidderId=p.id;
    log(room,`${p.name} bid $${amount} for ${SPACES[room.auction.space].name}.`);
    // This MVP closes the auction when the same bidder bids twice or when a client bids a large amount.
    if(amount>=SPACES[room.auction.space].price*2 || (room.auction.lastBidder===p.id)){
      const a=room.auction, winner=playerFor(room,a.bidderId);
      if(winner){winner.money-=a.currentBid;winner.properties.push(a.space);room.owner[a.space]=winner.id;log(room,`${winner.name} won ${SPACES[a.space].name} for $${a.currentBid}.`);}
      room.auction=null;
    } else room.auction.lastBidder=p.id;
    broadcast(room);cb?.({ok:true});
  });

  socket.on("endTurn",cb=>{
    const room=roomFor(socket),p=playerFor(room,socket.id);
    if(!room||!p||room.players[room.turn]?.id!==p.id)return cb?.({ok:false,error:"Not your turn."});
    if(room.auction)return cb?.({ok:false,error:"Auction in progress."});
    room.turn=nextActive(room,room.turn);broadcast(room);cb?.({ok:true});
  });

  socket.on("build",({space},cb)=>{
    const room=roomFor(socket),p=playerFor(room,socket.id),idx=Number(space),s=SPACES[idx];
    if(!p||!s||s.type!=="property"||room.owner[idx]!==p.id)return cb?.({ok:false,error:"You do not own this property."});
    if(p.mortgaged[idx])return cb?.({ok:false,error:"Unmortgage the property first."});
    if(!ownsGroup(room,p,s.group))return cb?.({ok:false,error:"Own the complete color group first."});
    const current=p.houses[idx]||0;
    if(current>=5)return cb?.({ok:false,error:"Maximum reached."});
    if(p.money<s.house)return cb?.({ok:false,error:"Not enough money."});
    p.money-=s.house;p.houses[idx]=current+1;log(room,`${p.name} built on ${s.name}.`);broadcast(room);cb?.({ok:true});
  });

  socket.on("mortgage",({space},cb)=>{
    const room=roomFor(socket),p=playerFor(room,socket.id),idx=Number(space),s=SPACES[idx];
    if(!p||room.owner[idx]!==p.id)return cb?.({ok:false,error:"Not your property."});
    if(p.houses[idx])return cb?.({ok:false,error:"Sell buildings before mortgaging."});
    if(p.mortgaged[idx]){const cost=Math.ceil((s.price*.55));if(p.money<cost)return cb?.({ok:false,error:"Not enough cash."});p.money-=cost;delete p.mortgaged[idx];log(room,`${p.name} unmortgaged ${s.name}.`);}
    else {p.money+=Math.floor(s.price*.5);p.mortgaged[idx]=true;log(room,`${p.name} mortgaged ${s.name}.`);}
    broadcast(room);cb?.({ok:true});
  });

  socket.on("sellBuilding",({space},cb)=>{
    const room=roomFor(socket),p=playerFor(room,socket.id),idx=Number(space);
    if(!p||room.owner[idx]!==p.id||!p.houses[idx])return cb?.({ok:false,error:"No building to sell."});
    p.houses[idx]--;p.money+=Math.floor(SPACES[idx].house*.5);log(room,`${p.name} sold a building on ${SPACES[idx].name}.`);broadcast(room);cb?.({ok:true});
  });

  socket.on("trade",({to,space,money},cb)=>{
    const room=roomFor(socket),from=playerFor(room,socket.id),target=playerFor(room,to),idx=Number(space),cash=Math.max(0,Number(money)||0);
    if(!from||!target||from.id===target.id||room.owner[idx]!==from.id||from.mortgaged[idx])return cb?.({ok:false,error:"Invalid trade."});
    if(from.houses[idx])return cb?.({ok:false,error:"Sell buildings first."});
    if(from.money<cash)return cb?.({ok:false,error:"Not enough cash."});
    from.money-=cash;target.money+=cash;room.owner[idx]=target.id;from.properties=from.properties.filter(x=>x!==idx);target.properties.push(idx);
    log(room,`${from.name} traded ${SPACES[idx].name} to ${target.name} for $${cash}.`);broadcast(room);cb?.({ok:true});
  });

  socket.on("chat",({text})=>{
    const room=roomFor(socket),p=playerFor(room,socket.id);if(!room||!p)return;
    text=String(text||"").trim().slice(0,160);if(text)io.to(room.code).emit("chat",{name:p.name,color:p.color,text});
  });

  socket.on("rematch",cb=>{
    const room=roomFor(socket);if(!room)return;
    if(!room.winner)return cb?.({ok:false,error:"Finish the current game first."});
    resetForRematch(room);log(room,"Rematch ready.");broadcast(room);cb?.({ok:true});
  });

  socket.on("disconnect",()=>{
    const room=roomFor(socket);if(!room)return;
    const p=playerFor(room,socket.id);if(p){p.connected=false;if(!room.started){room.players=room.players.filter(x=>x.id!==socket.id);if(!room.players.length)rooms.delete(room.code);else broadcast(room);}else broadcast(room);}
  });
});

server.listen(PORT,()=>console.log(`City Tycoon running on port ${PORT}`));
