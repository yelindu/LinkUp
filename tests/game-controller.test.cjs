const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
// Use Creator's installed compiler; no extra project dependency is required.
const ts = require('C:/ProgramData/cocos/editors/Creator/3.8.7/resources/app.asar.unpacked/node_modules/typescript/lib/typescript.js');

function fixture({ emptyBoard = false, failAssets = false, failAudio = false, deferAudio = false, withButtons = false, withResultPanel = true, resultOnCanvas = false, customResultNames = false, withPetHUD = true, withCheckTemplate = true, withOpenGate = true, legacyProgress = false, random = Math.random } = {}) {
    class Vec3 {
        constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
        clone(){return new Vec3(this.x,this.y,this.z);}
        multiplyScalar(n){this.x*=n;this.y*=n;this.z*=n;return this;}
    }
    class Component {
        constructor(){this.pending=[];}
        get isValid(){return this.node.isValid;}
        scheduleOnce(fn,delay){this.pending.push({fn,delay});}
        unschedule(fn){this.pending=this.pending.filter(item=>item.fn!==fn);}
        unscheduleAllCallbacks(){this.pending=[];}
    }
    class Node {
        constructor(name){this.name=name;this.children=[];this.parent=null;this.position=new Vec3();this.scale=new Vec3(1,1,1);this.active=true;this.isValid=true;this.components=new Map();this.events=new Map();}
        setParent(parent){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=parent;parent.children.push(this);}
        addChild(node){node.setParent(this);}
        addComponent(Type){const c=new Type();c.node=this;this.components.set(Type,c);c.onLoad?.();return c;}
        getComponent(Type){return this.components.get(Type)||null;}
        getChildByName(name){return this.children.find(node=>node.name===name)||null;}
        setPosition(x,y,z=0){this.position=typeof x==='object'?x.clone():new Vec3(x,y,z);}
        setScale(scale){this.scale=scale.clone();}
        setSiblingIndex(index){const children=this.parent.children;children.splice(children.indexOf(this),1);children.splice(index,0,this);}
        on(event,fn,target){const list=this.events.get(event)||[];list.push({fn,target});this.events.set(event,list);}
        off(event,fn,target){this.events.set(event,(this.events.get(event)||[]).filter(item=>item.fn!==fn||item.target!==target));}
        emit(event){for(const {fn,target} of this.events.get(event)||[])fn.call(target);}
    }
    Node.EventType={TOUCH_END:'touchend'};
    class UITransform extends Component {
        setContentSize(width,height){this.width=width;this.height=height;}
        get contentSize(){return {width:this.width,height:this.height};}
        convertToWorldSpaceAR(p){const r=p.clone();for(let n=this.node;n;n=n.parent){r.x+=n.position.x;r.y+=n.position.y;}return r;}
        convertToNodeSpaceAR(p){const r=p.clone();for(let n=this.node;n;n=n.parent){r.x-=n.position.x;r.y-=n.position.y;}return r;}
    }
    class Sprite extends Component {constructor(){super();this.color=new Color(255,255,255,255);}}
    Sprite.SizeMode={CUSTOM:0};Sprite.Type={FILLED:3};Sprite.FillType={HORIZONTAL:0};
    class SpriteFrame {constructor(name){this.name=name;}}
    const audioSources=[],audioPlays=[],audioWarnings=[],pendingAudioLoads=[];
    class AudioClip {constructor(name){this.name=name;}}
    class AudioSource extends Component {
        constructor(){super();this.clip=null;this.playing=false;this.playCount=0;this.stopCount=0;audioSources.push(this);}
        play(){if(this.clip){this.playing=true;this.playCount++;audioPlays.push(this.clip.name);}}
        stop(){this.playing=false;this.stopCount++;}
    }
    const input=new Node('Input');
    const Input={EventType:{TOUCH_END:'input-touch-end',MOUSE_UP:'input-mouse-up'}};
    class ProgressBar extends Component {constructor(){super();this.progress=1;}}
    class Animation extends Component {constructor(){super();this.played=[];this.stopCount=0;}play(name){this.played.push(name);}stop(){this.stopCount++;}}
    class Label extends Component {constructor(){super();this.string='';}}
    Label.HorizontalAlign={CENTER:1};Label.VerticalAlign={CENTER:1};
    class Graphics extends Component {clear(){}rect(){}roundRect(){}fill(){}moveTo(){}lineTo(){}stroke(){}}
    class BlockInputEvents extends Component {}
    class Button extends Component {constructor(){super();this.interactable=true;}}
    Button.EventType={CLICK:'click'};
    class Color {constructor(r,g,b,a){Object.assign(this,{r,g,b,a});}clone(){return new Color(this.r,this.g,this.b,this.a);}}
    class Layout extends Component {
        updateLayout(){this.node.children.forEach((n,i)=>n.setPosition(-260+(i%6)*104,260-Math.floor(i/6)*104,0));}
    }
    class Prefab {constructor(create){this.create=create;}}
    const createNode=(name,parent,w=100,h=100)=>{const n=new Node(name);if(parent)n.setParent(parent);n.addComponent(UITransform).setContentSize(w,h);return n;};
    const makeTile=()=>{
        const tile=createNode('Tile');
        createNode('Background',tile,96,96).addComponent(Sprite);
        createNode('Fruit',tile,72,78).addComponent(Sprite);
        createNode('Selected',tile).addComponent(Sprite);
        return tile;
    };
    const tweenCalls=[],stoppedTweenTargets=[];
    const cocos={
        _decorator:{ccclass:()=>Type=>Type,property:()=>()=>{}},
        Component,Node,Vec3,UITransform,Sprite,SpriteFrame,AudioClip,AudioSource,input,Input,ProgressBar,Animation,Label,Graphics,BlockInputEvents,Button,Color,Layout,Prefab,
        Layers:{Enum:{UI_2D:33554432}},instantiate:asset=>{
            if(asset instanceof Prefab)return asset.create();
            const clone=new Node(asset.name);clone.position=asset.position.clone();clone.scale=asset.scale.clone();clone.active=asset.active;
            for(const [Type,component] of asset.components){const copy=clone.addComponent(Type);Object.assign(copy,component);copy.node=clone;}
            return clone;
        },
        Tween:{stopAllByTarget(target){stoppedTweenTargets.push(target);}},
        tween:target=>{const steps=[];const chain={to(seconds,value){steps.push({seconds,value});return chain;},start(){tweenCalls.push({target,steps});Object.assign(target,steps[steps.length-1].value);return chain;}};return chain;},
        resources:{load(resourcePath,Type,callback){
            const finish=()=>{
                if(failAssets||(failAudio&&Type===AudioClip))return callback(new Error('Test asset load failure'));
                callback(null,Type===Prefab?new Prefab(makeTile):Type===AudioClip?new AudioClip(resourcePath):new SpriteFrame(resourcePath));
            };
            if(deferAudio&&Type===AudioClip)pendingAudioLoads.push(finish);else queueMicrotask(finish);
        }},
    };
    const cache=new Map();
    function load(name){
        if(cache.has(name))return cache.get(name).exports;
        const source=fs.readFileSync(path.join(__dirname,'../assets/scripts',name+'.ts'),'utf8');
        const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS,experimentalDecorators:true}}).outputText;
        const module={exports:{}};cache.set(name,module);
        vm.runInNewContext(compiled,{module,exports:module.exports,require:request=>request==='cc'?cocos:load(request.replace('./','')),console:{error(){},warn(...args){audioWarnings.push(args);}},Map,Math:Object.assign(Object.create(Math),{random}),Number,Promise,Error});
        return module.exports;
    }
    const canvas=createNode('Canvas',null,720,1280);
    const root=createNode('GameRoot',canvas,720,1280);
    const hud=createNode('HUD',root);
    const timer=createNode('TimerLabel',hud).addComponent(Label);
    const pairs=createNode('PairsLabel',hud).addComponent(Label);
    const instruction=createNode('InstructionLabel',root).addComponent(Label);
    const track=createNode(legacyProgress?'ProgressTrack':'progress_track',hud);
    const timeBar=legacyProgress?null:track.addComponent(ProgressBar);
    const timeFill=createNode(legacyProgress?'ProgressFill':'progress_fill',legacyProgress?track:hud).addComponent(Sprite);
    timeFill.spriteFrame=new SpriteFrame('progress_fill');
    const timeRedFill=createNode('progress_fill_red',hud).addComponent(Sprite);
    timeRedFill.spriteFrame=new SpriteFrame('progress_fill_red');
    if(timeBar)timeBar.barSprite=timeFill;
    const board=createNode('Board',root,620,620);board.addComponent(Layout);
    if(!emptyBoard)for(let i=0;i<36;i++)board.addChild(makeTile());
    let targetBoard=null,targetLabel=null,petAnimation=null,closedGate=null,openGate=null,checkTemplate=null;
    if(withPetHUD){
        const petHUD=createNode('PetHUD',root);
        targetBoard=createNode('Board',petHUD);
        for(let i=0;i<5;i++){const tile=makeTile();tile.name=`Tile${i+1}`;targetBoard.addChild(tile);}
        if(withCheckTemplate){
            checkTemplate=createNode('icon_complete',targetBoard,36,36);
            checkTemplate.setPosition(30,-30);checkTemplate.addComponent(Sprite).spriteFrame=new SpriteFrame('complete');
        }
        targetLabel=createNode('label',createNode('progress_track',petHUD)).addComponent(Label);targetLabel.string='2/5';
        const pet=createNode('Pet',petHUD);
        petAnimation=createNode('rescued_00',pet).addComponent(Animation);
        closedGate=createNode('gate_closed_front',pet);closedGate.addComponent(Sprite).spriteFrame=new SpriteFrame('closed');
        if(withOpenGate){openGate=createNode('gate_open_front',pet);openGate.addComponent(Sprite).spriteFrame=new SpriteFrame('open');}
    }
    createNode('Effects',root);createNode('NiceMatch',root);
    createNode('HintButton',root);
    const shuffleButton=createNode('ShuffeButton',root);
    const shuffleIcon=createNode('Icon',shuffleButton).addComponent(Sprite);
    createNode('Label',shuffleButton).addComponent(Label).string='打乱';
    const shuffleCount=createNode('x1',shuffleButton).addComponent(Label);
    if(withButtons)shuffleButton.addComponent(Button);
    let resultPanel=null,resultCard=null,resultTitle=null,resultMessage=null,restartButton=null;
    let resultMask=null,resultWinInfo=null,resultLoseInfo=null,resultWinTime=null,resultLosePairs=null,resultLoseTargets=null;
    let resultPetAnimation=null,resultClosedGate=null,resultOpenGate=null,resultRestartLabel=null,resultButtonSprite=null;
    if(withResultPanel){
        resultPanel=createNode(customResultNames?'MyResult':'ResulePanel',resultOnCanvas?canvas:root,680,1200);
        resultPanel.setPosition(12,24,0);
        resultMask=createNode('Mask',resultPanel,680,1200);
        resultCard=createNode(customResultNames?'Window':'Card',resultPanel,540,310);
        resultCard.addComponent(Sprite);
        resultTitle=createNode(customResultNames?'Heading':'Title',resultCard).addComponent(Label);
        resultMessage=createNode(customResultNames?'Description':'Message',resultCard).addComponent(Label);
        restartButton=createNode(customResultNames?'Again':'RestartButton',resultCard,240,64);
        if(withButtons)restartButton.addComponent(Button);
        resultButtonSprite=createNode('button_hint_base',restartButton).addComponent(Sprite);
        resultButtonSprite.spriteFrame=new SpriteFrame('green_button');
        resultRestartLabel=createNode('Label',restartButton).addComponent(Label);
        const infoRow=createNode('InfoRow',resultCard);
        resultWinInfo=createNode('WinInfo',infoRow);resultWinTime=createNode('Label',resultWinInfo).addComponent(Label);
        resultLoseInfo=createNode('LoseInfo',infoRow);
        resultLosePairs=createNode('Label',createNode('hud_panel',resultLoseInfo)).addComponent(Label);
        resultLoseTargets=createNode('Label',createNode('hud_panel',resultLoseInfo)).addComponent(Label);
        const resultPet=createNode('Pet',createNode('PetHUD',createNode('PetDisplay',resultCard)));
        resultPetAnimation=createNode('rescued_00',resultPet).addComponent(Animation);
        resultClosedGate=createNode('gate_closed_front',resultPet);resultOpenGate=createNode('gate_open_front',resultPet);
    }
    const {GameController}=load('GameController');
    const controller=root.addComponent(GameController);
    controller.resultLoseButtonFrame=new SpriteFrame('blue_button');
    if(customResultNames){
        controller.resultPanel=resultPanel;controller.resultTitle=resultTitle;
        controller.resultMessage=resultMessage;controller.restartButton=restartButton;
    }
    return {
        audioSources,audioPlays,audioWarnings,pendingAudioLoads,input,Input,timeRedFill,shuffleButton,shuffleIcon,shuffleCount,Button,
        resultMask,resultWinInfo,resultLoseInfo,resultWinTime,resultLosePairs,resultLoseTargets,resultPetAnimation,resultClosedGate,resultOpenGate,resultRestartLabel,resultButtonSprite,
        controller,root,board,targetBoard,targetSprites:targetBoard?.children.filter(node=>node.getChildByName('Fruit')).map(node=>node.getChildByName('Fruit').getComponent(Sprite))??[],targetLabel,petAnimation,closedGate,openGate,checkTemplate,timeBar,timeFill,timer,pairs,instruction,resultPanel,resultCard,resultTitle,resultMessage,restartButton,tweenCalls,stoppedTweenTargets,rules:load('LinkRules'),
        click:cell=>board.children[cell.row*6+cell.col].emit('touchend'),
        flushMatch(){const pending=controller.pending.filter(item=>item.delay===0.2);controller.pending=controller.pending.filter(item=>item.delay!==0.2);pending.forEach(item=>item.fn.call(controller));},
        clickHint(){root.getChildByName('HintButton').emit('touchend');},
        clickShuffle(){shuffleButton.emit(withButtons?'click':'touchend');},
        clickRestart(){restartButton.emit(withButtons?'click':'touchend');},
    };
}

test('startup loads six fruits, binds existing tiles, and starts the countdown',async()=>{
    const f=fixture();await f.controller.start();
    assert.equal(f.controller.state,'playing');
    assert.equal(f.timer.string,'00:45');assert.equal(f.pairs.string,'18');
    assert.equal(f.board.children.length,36);assert.equal(new Set(f.controller.board.flat()).size,6);
    assert.equal(f.root.getChildByName('NiceMatch').active,false);
});
test('an empty Board instantiates 36 tiles from the existing prefab',async()=>{
    const f=fixture({emptyBoard:true});await f.controller.start();
    assert.equal(f.controller.state,'playing');assert.equal(f.board.children.length,36);
});

test('the game scene preloads all six fruit frames and starts without runtime image downloads',async()=>{
    const scene=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/scene.scene'),'utf8'));
    const bindings=scene.find(item=>Array.isArray(item.fruitFrames)).fruitFrames;
    const fruits=['apple','banana','grape','strawberry','watermelon','orange'];
    const expected=fruits.map(name=>{
        const meta=JSON.parse(fs.readFileSync(path.join(__dirname,`../assets/resources/Picture/concept_ui/fruits/fruit_${name}.png.meta`),'utf8'));
        return Object.values(meta.subMetas).find(item=>item.importer==='sprite-frame').uuid;
    });
    assert.deepEqual(bindings.map(frame=>frame.__uuid__),expected,'scene dependencies must include every fruit in controller order');
    const f=fixture({failAssets:true});
    const frames=bindings.map(frame=>({name:frame.__uuid__}));
    f.controller.fruitFrames=frames;
    await f.controller.start();
    assert.equal(f.controller.state,'playing');
    assert.equal(f.controller.fruitFrames,frames,'reuse preloaded frames');
    assert.equal(f.controller.board.flat().filter(Boolean).length,36);
});

test('five HUD targets refresh on restart and the first has a legal opening pair across 100 rounds',async()=>{
    let seed=42;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const f=fixture({random});await f.controller.start();
    const targetNodes=f.targetBoard.children.slice();
    const sequences=new Set(),firstTypes=new Set();
    for(let round=0;round<100;round++){
        if(round)f.controller.restart();
        assert.equal(f.controller.state,'playing');
        const types=f.targetSprites.map(sprite=>f.controller.fruitFrames.indexOf(sprite.spriteFrame)+1);
        assert.equal(types.length,5);
        assert.ok(types.every(type=>type>=1&&type<=6),'every target uses a loaded fruit');
        assert.ok(types.every(type=>types.filter(value=>value===type).length<=2),`round ${round}: a fruit may appear at most twice`);
        sequences.add(types.join(','));firstTypes.add(types[0]);
        const cells=[];
        f.controller.board.forEach((row,r)=>row.forEach((type,c)=>{if(type===types[0])cells.push({row:r,col:c});}));
        assert.ok(cells.some((a,i)=>cells.slice(i+1).some(b=>f.rules.findPath(f.controller.board,a,b))),`round ${round}: first target must be connectable now`);
        assert.deepEqual(f.targetBoard.children,targetNodes,'reuse the editor target nodes');
        assert.equal(f.board.children.length,36);
    }
    assert.ok(sequences.size>1,'the five-target sequence must vary');
    assert.ok(firstTypes.size>1,'the first target must also vary');
});

test('target generation caps each fruit at two even when random always returns zero',async()=>{
    const f=fixture({random:()=>0});await f.controller.start();
    for(let round=0;round<3;round++){
        if(round)f.controller.restart();
        assert.equal(f.controller.state,'playing');
        const types=Array.from(f.controller.targetTypes);
        assert.equal(types.length,5);
        assert.ok(types.every(type=>types.filter(value=>value===type).length<=2));
        assert.deepEqual(f.targetSprites.map(sprite=>f.controller.fruitFrames.indexOf(sprite.spriteFrame)+1),types);
    }
});

test('a scene without PetHUD still starts normally',async()=>{
    const f=fixture({withPetHUD:false});await f.controller.start();
    assert.equal(f.controller.state,'playing');assert.equal(f.board.children.length,36);
});

test('an incomplete target row reports a setup error instead of showing stale targets',async()=>{
    const f=fixture();f.targetBoard.children.splice(0,1);await f.controller.start();
    assert.equal(f.controller.state,'error');assert.match(f.instruction.string,/five|5/i);
});

function setPairs(f,types){
    f.controller.board=Array.from({length:6},()=>Array(6).fill(0));
    types.forEach((type,i)=>{
        const row=Math.floor(i/3),col=(i%3)*2;
        f.controller.board[row][col]=f.controller.board[row][col+1]=type;
    });
    f.controller.pairsLeft=types.length;f.controller.renderBoard();
}
function matchPair(f,index){
    const row=Math.floor(index/3),col=(index%3)*2;
    f.click({row,col});f.click({row,col:col+1});f.flushMatch();
}

test('five ordered targets show five separate checks, rescue the pet, and fully reset on restart',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.targetTypes=[1,2,3,4,5];setPairs(f,[1,2,3,4,5,6]);
    assert.equal(f.targetLabel.string,'0/5');
    assert.equal(f.checkTemplate.active,false);assert.equal(f.targetBoard.children.length,6);
    for(let i=0;i<5;i++){
        f.click({row:Math.floor(i/3),col:(i%3)*2});
        f.click({row:Math.floor(i/3),col:(i%3)*2+1});
        assert.equal(f.targetLabel.string,`${i}/5`,'do not count before removal completes');
        f.flushMatch();
        assert.equal(f.targetLabel.string,`${i+1}/5`);
        assert.deepEqual(f.controller.targetChecks.map(check=>check.active),[0,1,2,3,4].map(j=>j<=i));
    }
    assert.equal(f.controller.state,'won');assert.equal(f.controller.pairsLeft,1,'target victory does not require clearing the board');
    assert.equal(f.closedGate.active,false);assert.equal(f.openGate.active,true);
    assert.equal(f.petAnimation.played.at(-1),'pet_rescued_v2');
    const checks=f.controller.targetChecks.slice();
    f.restartButton.emit('touchend');
    assert.equal(f.targetLabel.string,'0/5');assert.ok(checks.every(check=>!check.active));
    assert.equal(f.closedGate.active,true);assert.equal(f.openGate.active,false);
    assert.equal(f.petAnimation.played.at(-1),'pet_waiting_v2');
    assert.deepEqual(f.controller.targetChecks,checks);assert.equal(f.targetBoard.children.length,6);
    checks.forEach((check,i)=>assert.equal(check.parent,f.targetSprites[i].node.parent));
});

test('removing a non-target pair clears progress, while an invalid selection does not',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.targetTypes=[1,2,3,4,5];setPairs(f,[1,6,1,2,5]);
    matchPair(f,0);assert.equal(f.targetLabel.string,'1/5');
    f.click({row:0,col:2});f.click({row:0,col:4});
    assert.equal(f.targetLabel.string,'1/5');
    f.controller.clearSelection();matchPair(f,1);
    assert.equal(f.targetLabel.string,'0/5');assert.ok(f.controller.targetChecks.every(check=>!check.active));
    matchPair(f,2);matchPair(f,3);assert.equal(f.targetLabel.string,'2/5');
    f.controller.update(46);
    assert.equal(f.controller.state,'lost');assert.equal(f.closedGate.active,true);assert.equal(f.openGate.active,false);
    assert.equal(f.timeBar.progress,0);
});

test('timeout and restart cancel a pending target completion without awarding a check',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.targetTypes=[1,2,3,4,5];setPairs(f,[1,2,3,4,5,6]);
    f.click({row:0,col:0});f.click({row:0,col:1});
    f.controller.update(46);f.flushMatch();
    assert.equal(f.targetLabel.string,'0/5');assert.ok(f.controller.targetChecks.every(check=>!check.active));
    f.controller.restart();const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);f.click(hint.b);f.controller.restart();f.flushMatch();
    assert.equal(f.targetLabel.string,'0/5');assert.ok(f.controller.targetChecks.every(check=>!check.active));
});

test('the scene ProgressBar follows remaining time and freezes at the winning value',async()=>{
    const f=fixture();await f.controller.start();
    assert.equal(f.timeBar.progress,1);f.controller.update(15);
    assert.equal(f.timer.string,'00:30');assert.equal(f.timeBar.progress,30/45);
    setPairs(f,[1]);matchPair(f,0);
    assert.equal(f.controller.state,'won');assert.equal(f.openGate.active,true);
    f.controller.update(20);assert.equal(f.timeBar.progress,30/45);
    f.controller.restart();assert.equal(f.timeBar.progress,1);
});

for(const legacyProgress of [false,true])test(`time bar flashes below ten seconds and accelerates below five (${legacyProgress?'legacy Sprite':'ProgressBar'})`,async()=>{
    const f=fixture({legacyProgress});
    const original=f.timeFill.spriteFrame,red=f.timeRedFill.spriteFrame;
    const tint=f.timeFill.color.clone();
    await f.controller.start();
    assert.equal(f.timeRedFill.node.active,false,'hide the reference node to avoid a second bar');
    assert.equal(f.timeFill.sizeMode,f.timeFill.constructor.SizeMode.CUSTOM,'frame changes must preserve the progress bar width');
    const at=seconds=>{f.controller.secondsLeft=seconds;f.controller.update(0);return f.timeFill.spriteFrame;};
    assert.deepEqual(at(10),original,'exactly ten seconds is not a warning');
    assert.equal(at(9.95),red,'show the red image instead of tinting the green one');
    assert.deepEqual(f.timeFill.color,tint,'keep the sprite tint unchanged');
    assert.deepEqual(at(9.55),original,'slow flash restores the green image');
    assert.deepEqual(at(9.15),red,'slow flash repeats after 0.8 seconds');
    assert.deepEqual(at(5.15),red);assert.deepEqual(at(5),red,'exactly five seconds still uses the slow phase');
    assert.deepEqual(at(4.95),red);assert.deepEqual(at(4.8),original);
    assert.deepEqual(at(4.65),red,'fast flash repeats after 0.3 seconds');
    const ratio=4.65/45;
    assert.equal(legacyProgress?f.timeFill.fillRange:f.timeBar.progress,ratio,'flashing does not affect countdown progress');
    f.controller.restart();assert.equal(f.timeFill.spriteFrame,original);
    at(4.95);f.controller.update(5);
    assert.equal(f.controller.state,'lost');assert.equal(f.timeFill.spriteFrame,original);
    f.controller.restart();at(9.95);setPairs(f,[1]);
    f.click({row:0,col:0});f.click({row:0,col:1});
    assert.equal(f.controller.state,'resolving');assert.deepEqual(at(9.55),original,'warning continues during a match');
    at(9.15);f.flushMatch();
    assert.equal(f.controller.state,'won');assert.equal(f.timeFill.spriteFrame,original);
    f.controller.update(1);assert.equal(f.timeFill.spriteFrame,original);
});

test('a missing red image leaves the normal time bar usable',async()=>{
    const f=fixture();f.timeRedFill.spriteFrame=null;
    const original=f.timeFill.spriteFrame;
    await f.controller.start();f.controller.update(40.05);
    assert.equal(f.controller.state,'playing');assert.equal(f.timeFill.spriteFrame,original);
    assert.equal(f.timeBar.progress,f.controller.secondsLeft/45);
});

test('a legacy scene loads check images and swaps the gate frame without an open-gate node',async()=>{
    const f=fixture({withCheckTemplate:false,withOpenGate:false,legacyProgress:true});await f.controller.start();
    assert.equal(f.controller.state,'playing');assert.equal(f.targetBoard.children.length,5);
    assert.equal(f.controller.targetChecks.length,5);
    assert.ok(f.controller.targetChecks.every(check=>!check.active));
    f.controller.update(15);assert.equal(f.timeFill.fillRange,30/45);
    const closedFrame=f.controller.closedGateFrame;
    setPairs(f,[1]);matchPair(f,0);
    assert.equal(f.controller.state,'won');
    assert.match(f.closedGate.getComponent(f.timeFill.constructor).spriteFrame.name,/gate_open_front/);
    f.controller.restart();
    assert.equal(f.closedGate.getComponent(f.timeFill.constructor).spriteFrame,closedFrame);
    assert.equal(f.timeFill.fillRange,1);
});

test('matching clears only two contents while retaining all layout cells and locking extra taps',async()=>{
    const f=fixture();await f.controller.start();
    const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);assert.equal(f.controller.selected.row,hint.a.row);
    f.click(hint.b);assert.equal(f.controller.state,'resolving');
    f.click({row:5,col:5});f.flushMatch();
    assert.equal(f.controller.state,'playing');assert.equal(f.pairs.string,'17');
    assert.equal(f.controller.board.flat().filter(Boolean).length,34);
    assert.equal(f.board.children.length,36);assert.ok(f.board.children.every(n=>n.active));
    assert.equal(f.board.children.filter(n=>!n.getChildByName('Background').active).length,2);
});
test('hint and shuffle work with the current scene names',async()=>{
    const f=fixture();await f.controller.start();
    f.clickHint();assert.equal(f.controller.hinted.length,2);
    const before=f.controller.board.flat().slice().sort().join(',');
    f.clickShuffle();assert.equal(f.controller.hinted.length,0);
    assert.equal(f.controller.board.flat().slice().sort().join(','),before);
    assert.ok(f.rules.findHint(f.controller.board));
});
test('the scene replay button hitbox covers its visible image',()=>{
    const scene=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/scene.scene'),'utf8'));
    const button=scene.find(item=>item.__type__==='cc.Node'&&item._name==='RestartButton');
    const image=button._children.map(ref=>scene[ref.__id__]).find(node=>node._name==='button_hint_base');
    const transform=node=>node._components.map(ref=>scene[ref.__id__]).find(component=>component.__type__==='cc.UITransform');
    const hit=transform(button),visual=transform(image);
    for(const [axis,size] of [['x','width'],['y','height']]){
        const visualMin=image._lpos[axis]-visual._contentSize[size]*visual._anchorPoint[axis]*image._lscale[axis];
        const visualMax=image._lpos[axis]+visual._contentSize[size]*(1-visual._anchorPoint[axis])*image._lscale[axis];
        assert.ok(-hit._contentSize[size]*hit._anchorPoint[axis]<=visualMin,`${axis}: hitbox starts before the image`);
        assert.ok(hit._contentSize[size]*(1-hit._anchorPoint[axis])>=visualMax,`${axis}: hitbox ends after the image`);
    }
});

test('one manual shuffle disables its button and restart via the actual Button click restores it',async()=>{
    const f=fixture({withButtons:true});await f.controller.start();
    assert.equal(f.shuffleCount.string,'x1');assert.equal(f.shuffleButton.getComponent(f.Button).interactable,true);
    f.controller.state='resolving';f.clickShuffle();assert.equal(f.controller.shufflesLeft,1);
    f.controller.state='playing';f.clickShuffle();
    assert.equal(f.controller.shufflesLeft,0);assert.equal(f.shuffleCount.string,'x0');
    assert.equal(f.shuffleButton.getComponent(f.Button).interactable,false);assert.equal(f.shuffleIcon.grayscale,true);
    const board=JSON.stringify(f.controller.board),sounds=f.audioPlays.length;
    for(let i=0;i<5;i++){f.clickShuffle();f.controller.requestShuffle();}
    assert.equal(JSON.stringify(f.controller.board),board);assert.equal(f.audioPlays.length,sounds);
    for(const won of [false,true]){
        f.controller.finish(won);
        assert.equal((f.restartButton.events.get('click')??[]).length,1);
        assert.equal((f.restartButton.events.get('touchend')??[]).length,0,'avoid a second restart on touch release');
        f.clickRestart();
        assert.equal(f.controller.state,'playing');assert.equal(f.resultPanel.active,false);
        assert.equal(f.controller.shufflesLeft,1);assert.equal(f.shuffleCount.string,'x1');
        assert.equal(f.shuffleButton.getComponent(f.Button).interactable,true);assert.equal(f.shuffleIcon.grayscale,false);
        f.clickShuffle();assert.equal(f.controller.shufflesLeft,0);
    }
    f.controller.onDestroy();
    assert.equal(f.restartButton.events.get('click').length,0);assert.equal(f.shuffleButton.events.get('click').length,0);
});

test('automatic deadlock shuffles work before and after the manual opportunity is spent',async()=>{
    const f=fixture({withButtons:true});await f.controller.start();
    const deadlock=()=>{
        f.controller.board=Array.from({length:6},()=>Array(6).fill(0));
        f.controller.board[0][0]=f.controller.board[1][1]=1;
        f.controller.board[0][1]=f.controller.board[1][0]=2;
        f.controller.pairsLeft=2;f.controller.renderBoard();
        assert.equal(f.rules.findHint(f.controller.board),null);
    };
    deadlock();f.clickHint();
    assert.ok(f.rules.findHint(f.controller.board));assert.equal(f.controller.shufflesLeft,1);
    f.clickShuffle();assert.equal(f.controller.shufflesLeft,0);
    deadlock();
    f.controller.board[4][3]=f.controller.board[4][4]=3;
    f.controller.pairsLeft=3;f.controller.renderBoard();f.controller.targetTypes=[6,6,5,5,4];
    f.click({row:4,col:3});f.click({row:4,col:4});f.flushMatch();
    assert.equal(f.controller.state,'playing');assert.ok(f.rules.findHint(f.controller.board));
    assert.equal(f.controller.shufflesLeft,0);assert.equal(f.shuffleCount.string,'x0');
});

test('timeout prevents a pending animation callback from removing tiles',async()=>{
    const f=fixture();await f.controller.start();const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);f.click(hint.b);f.controller.update(46);f.flushMatch();
    assert.equal(f.controller.state,'lost');assert.equal(f.timer.string,'00:00');
    assert.equal(f.controller.board.flat().filter(Boolean).length,36);
    assert.equal(f.root.getChildByName('ResulePanel').active,true);
});
test('restart cancels old round callbacks and resets time, selection, and counts',async()=>{
    const f=fixture();await f.controller.start();const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);f.click(hint.b);f.controller.update(2);f.controller.restart();
    const fresh=JSON.stringify(f.controller.board);f.flushMatch();
    assert.equal(JSON.stringify(f.controller.board),fresh);
    assert.equal(f.controller.state,'playing');assert.equal(f.timer.string,'00:45');assert.equal(f.pairs.string,'18');
    assert.equal(f.controller.selected,null);assert.equal(f.controller.hinted.length,0);
});
test('clearing the last pair wins, and the result button starts another round',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.board=Array.from({length:6},()=>Array(6).fill(0));
    f.controller.board[0][0]=f.controller.board[0][1]=1;f.controller.pairsLeft=1;f.controller.renderBoard();
    f.click({row:0,col:0});f.click({row:0,col:1});f.flushMatch();
    assert.equal(f.controller.state,'won');assert.equal(f.pairs.string,'0');
    f.restartButton.emit('touchend');
    assert.equal(f.controller.state,'playing');assert.equal(f.pairs.string,'18');
});
test('asset failures produce an actionable setup error and never start the timer',async()=>{
    const f=fixture({failAssets:true});await f.controller.start();f.controller.update(10);
    assert.equal(f.controller.state,'error');assert.match(f.instruction.string,/Setup error.*asset load failure/);
});
test('inspector result bindings preserve the editor-built hierarchy and layout',async()=>{
    const f=fixture({customResultNames:true});
    const original={x:f.resultPanel.position.x,y:f.resultPanel.position.y,panelChildren:f.resultPanel.children.length,cardChildren:f.resultCard.children.length,components:f.resultPanel.components.size};
    await f.controller.start();f.controller.update(46);
    assert.equal(f.resultPanel.active,true);
    assert.equal(f.resultTitle.string,'时间到啦');assert.equal(f.resultMessage.string,'小猫还在等你，再试一次吧！');
    assert.deepEqual({x:f.resultPanel.position.x,y:f.resultPanel.position.y,panelChildren:f.resultPanel.children.length,cardChildren:f.resultCard.children.length,components:f.resultPanel.components.size},original);
    f.restartButton.emit('touchend');assert.equal(f.controller.state,'playing');assert.equal(f.resultPanel.active,false);
});
test('an unfinished result UI does not prevent playing or finishing a round',async()=>{
    const f=fixture({withResultPanel:false});await f.controller.start();
    assert.equal(f.controller.state,'playing');f.controller.update(46);
    assert.equal(f.controller.state,'lost');assert.equal(f.instruction.string,'时间到啦');
    assert.equal(f.root.getChildByName('ResultPanel'),null);
    f.controller.restart();assert.equal(f.controller.state,'playing');
});

test('timeout fills the nested loss stats, closes the gate, and restarts only once per tap',async()=>{
    const f=fixture({resultOnCanvas:true});await f.controller.start();
    assert.ok(f.controller.resultPanel===f.resultPanel,'find the result panel beside GameRoot on Canvas');assert.equal(f.resultPanel.active,false);
    assert.ok(Array.from(f.resultMask.components.values()).some(component=>component.constructor.name==='BlockInputEvents'));
    f.controller.targetsCompleted=2;f.controller.pairsLeft=4;
    f.controller.update(46);
    assert.equal(f.resultTitle.string,'时间到啦');assert.equal(f.resultPanel.active,true);
    assert.equal(f.resultWinInfo.active,false);assert.equal(f.resultLoseInfo.active,true);
    assert.equal(f.resultLosePairs.string,'棋盘剩余 4 对');assert.equal(f.resultLoseTargets.string,'连续目标 2/5');
    assert.equal(f.resultClosedGate.active,true);assert.equal(f.resultOpenGate.active,false);
    assert.equal(f.resultPetAnimation.played.at(-1),'pet_waiting_v2');
    assert.equal(f.resultRestartLabel.string,'重新挑战');assert.equal(f.resultButtonSprite.spriteFrame.name,'blue_button');
    const board=JSON.stringify(f.controller.board);f.clickHint();f.clickShuffle();f.click({row:0,col:0});
    assert.equal(JSON.stringify(f.controller.board),board,'result state locks board and tools');
    assert.equal(f.restartButton.events.get('touchend').length,1);
    f.restartButton.emit('touchend');
    assert.equal(f.controller.state,'playing');assert.equal(f.resultPanel.active,false);
    assert.equal(f.controller.targetsCompleted,0);assert.equal(f.controller.pairsLeft,18);
    assert.equal(f.resultPetAnimation.stopCount,2,'stop result animation on initial and replay restart');
    f.controller.onDestroy();assert.equal(f.restartButton.events.get('touchend').length,0);
});

test('ordered-target and board-clear wins show the right text, time, gate, and button image',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.targetTypes=[1,2,3,4,5];setPairs(f,[1,2,3,4,5,6]);
    f.controller.update(36.8);
    for(let i=0;i<5;i++)matchPair(f,i);
    assert.equal(f.resultTitle.string,'救援成功！');assert.equal(f.resultMessage.string,'连续完成5次正确配对');
    assert.equal(f.resultWinTime.string,'剩余时间 09 秒');
    assert.equal(f.resultWinInfo.active,true);assert.equal(f.resultLoseInfo.active,false);
    assert.equal(f.resultClosedGate.active,false);assert.equal(f.resultOpenGate.active,true);
    assert.equal(f.resultPetAnimation.played.at(-1),'pet_rescued_v2');
    assert.equal(f.resultRestartLabel.string,'再救一次');assert.equal(f.resultButtonSprite.spriteFrame.name,'green_button');
    f.restartButton.emit('touchend');f.controller.update(46);
    assert.equal(f.resultButtonSprite.spriteFrame.name,'blue_button');
    f.restartButton.emit('touchend');setPairs(f,[6]);matchPair(f,0);
    assert.equal(f.resultMessage.string,'全部水果已清空');
    assert.equal(f.resultButtonSprite.spriteFrame.name,'green_button');
    assert.equal(f.resultWinInfo.active,true);assert.equal(f.resultLoseInfo.active,false);
});

test('matching no longer displays the NiceMatch popup',async()=>{
    const f=fixture();await f.controller.start();setPairs(f,[1,2]);matchPair(f,0);
    assert.equal(f.root.getChildByName('NiceMatch').active,false);
    assert.equal(f.controller.pending.some(item=>item.delay===0.45),false);
});
test('fruit clicks pulse 1 to 1.1 to 1 without scaling the tile or board, including rapid clicks',async()=>{
    const f=fixture();await f.controller.start();
    const tile=f.board.children[0],fruit=tile.getChildByName('Fruit'),background=tile.getChildByName('Background');
    f.tweenCalls.length=0;f.stoppedTweenTargets.length=0;
    f.click({row:0,col:0});
    // A second click while visually between animation frames must still use the original scale.
    fruit.setScale(fruit.scale.clone().multiplyScalar(1.06));
    f.click({row:0,col:0});
    assert.equal(f.tweenCalls.length,2);
    for(const call of f.tweenCalls){
        assert.equal(call.target,fruit);
        assert.deepEqual(call.steps.map(step=>step.value.scale.x),[1.1,1]);
        assert.deepEqual(call.steps.map(step=>step.value.scale.y),[1.1,1]);
    }
    assert.ok(f.stoppedTweenTargets.filter(target=>target===fruit).length>=2);
    assert.equal(fruit.scale.x,1);assert.equal(fruit.scale.y,1);
    for(const node of [tile,background,f.board]){assert.equal(node.scale.x,1);assert.equal(node.scale.y,1);}
});
test('clicking a removed cell does not trigger a fruit pulse',async()=>{
    const f=fixture();await f.controller.start();const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);f.click(hint.b);f.flushMatch();
    f.tweenCalls.length=0;f.click(hint.a);
    assert.equal(f.tweenCalls.length,0);assert.equal(f.pairs.string,'17');
});

test('music waits for interaction, starts once, and reuses its sources when restarting',async()=>{
    const f=fixture();await f.controller.start();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.audioSources.length,2);
    const [music,sound]=f.audioSources;
    assert.equal(Object.keys(f.controller.audioClips).length,9);
    assert.equal(music.loop,true);assert.equal(sound.loop,false);
    assert.equal(music.volume,0.2);assert.equal(sound.volume,0.5);
    assert.equal(music.playCount,0);
    f.input.emit(f.Input.EventType.TOUCH_END);f.input.emit(f.Input.EventType.MOUSE_UP);
    f.click({row:0,col:0});f.click({row:0,col:0});
    assert.equal(music.playCount,1,'touch/mouse duplicate events must not restart music');
    f.controller.restart();
    assert.equal(music.playCount,2);assert.equal(f.audioSources.length,2);
    assert.equal(sound.playing,false,'restart stops the previous short sound');
    f.controller.onDestroy();
    assert.equal(music.playing,false);assert.equal(sound.playing,false);
    assert.equal(f.input.events.get(f.Input.EventType.TOUCH_END).length,0);
    assert.equal(f.input.events.get(f.Input.EventType.MOUSE_UP).length,0);
});

test('all eight effects are connected to real controller actions',async()=>{
    const f=fixture();await f.controller.start();
    f.controller.targetTypes=[1,2,3,4,5];setPairs(f,[6,1,6,1,2,3,4,5,6]);
    matchPair(f,0);assert.match(f.audioPlays.at(-1),/match_success$/);
    matchPair(f,1);assert.match(f.audioPlays.at(-1),/target_complete$/);
    f.click({row:0,col:4});f.click({row:1,col:0});
    assert.match(f.audioPlays.at(-1),/match_error$/);
    f.controller.clearSelection();matchPair(f,2);
    assert.equal(f.targetLabel.string,'0/5');assert.match(f.audioPlays.at(-1),/match_error$/);
    matchPair(f,3);matchPair(f,4);
    f.clickHint();assert.match(f.audioPlays.at(-1),/hint$/);
    f.clickShuffle();assert.match(f.audioPlays.at(-1),/shuffle$/);
    setPairs(f,[3,4,5,6]);matchPair(f,0);matchPair(f,1);matchPair(f,2);
    assert.equal(f.controller.state,'won');assert.match(f.audioPlays.at(-1),/rescue_win$/);
    assert.equal(f.audioSources[0].playing,false);
    const afterWin=f.audioPlays.length;f.clickHint();f.clickShuffle();f.click({row:1,col:0});
    f.input.emit(f.Input.EventType.TOUCH_END);
    assert.equal(f.audioPlays.length,afterWin,'finished rounds ignore further actions and do not resume music');
    f.controller.restart();f.controller.update(46);assert.match(f.audioPlays.at(-1),/time_up$/);
    const effects=new Set(f.audioPlays.filter(path=>path.includes('/sfx/')).map(path=>path.split('/').at(-1)));
    assert.deepEqual([...effects].sort(),['tile_select','match_success','target_complete','match_error','hint','shuffle','rescue_win','time_up'].sort());
});

test('a canceled match cannot play success audio after timeout or restart',async()=>{
    const f=fixture();await f.controller.start();
    const hint=f.rules.findHint(f.controller.board);
    f.click(hint.a);f.click(hint.b);
    const resolvingCount=f.audioPlays.length;f.click({row:5,col:5});
    assert.equal(f.audioPlays.length,resolvingCount,'extra taps during a match are silent');
    f.controller.update(46);const lostCount=f.audioPlays.length;f.flushMatch();
    assert.equal(f.audioPlays.length,lostCount);assert.match(f.audioPlays.at(-1),/time_up$/);
    f.controller.restart();const next=f.rules.findHint(f.controller.board);
    f.click(next.a);f.click(next.b);f.controller.restart();
    const restartedCount=f.audioPlays.length;f.flushMatch();
    assert.equal(f.audioPlays.length,restartedCount);
});

test('a round that ends before any interaction never starts music on the result screen',async()=>{
    const f=fixture();await f.controller.start();
    await new Promise(resolve=>setImmediate(resolve));f.controller.update(46);
    assert.equal(f.audioPlays.length,0);
    f.input.emit(f.Input.EventType.TOUCH_END);
    assert.equal(f.audioPlays.length,0);
    f.controller.restart();assert.equal(f.audioSources[0].playCount,1);
});

test('audio load failures leave gameplay available without playing missing clips',async()=>{
    const f=fixture({failAudio:true});await f.controller.start();
    assert.equal(f.controller.state,'playing');assert.equal(f.audioWarnings.length,9);
    const hint=f.rules.findHint(f.controller.board);f.click(hint.a);f.click(hint.b);f.flushMatch();
    assert.equal(f.pairs.string,'17');assert.equal(f.audioPlays.length,0);
});

test('audio loading that finishes after scene destruction cannot start playback',async()=>{
    const f=fixture({deferAudio:true});const starting=f.controller.start();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.pendingAudioLoads.length,9);
    f.root.isValid=false;f.controller.onDestroy();
    f.pendingAudioLoads.forEach(finish=>finish());await starting;
    assert.equal(f.audioPlays.length,0);assert.equal(Object.keys(f.controller.audioClips).length,0);
});

test('the board starts before slow audio, and an early interaction starts music once it loads',async()=>{
    const f=fixture({deferAudio:true});const starting=f.controller.start();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.pendingAudioLoads.length,9);
    assert.equal(f.controller.state,'playing','audio downloads must not hold the board in loading');
    assert.equal(f.board.children.length,36);
    assert.ok(f.board.children.every(node=>node.getChildByName('Fruit').active));
    f.controller.update(1);assert.equal(f.timer.string,'00:44');
    f.input.emit(f.Input.EventType.TOUCH_END);
    assert.equal(f.audioSources[0].playCount,0);
    f.pendingAudioLoads.forEach(finish=>finish());await starting;
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.audioSources[0].playCount,1,'no second click is required after loading');
});

test('audio arriving after an interacted round has timed out cannot start background music',async()=>{
    const f=fixture({deferAudio:true});const starting=f.controller.start();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.controller.state,'playing');
    f.input.emit(f.Input.EventType.MOUSE_UP);f.controller.update(46);
    f.pendingAudioLoads.forEach(finish=>finish());await starting;
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(f.controller.state,'lost');assert.equal(f.audioSources[0].playCount,0);
    f.controller.restart();assert.equal(f.audioSources[0].playCount,1);
});
