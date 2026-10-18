const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
// Use Creator's installed compiler; no extra project dependency is required.
const ts = require('C:/ProgramData/cocos/editors/Creator/3.8.7/resources/app.asar.unpacked/node_modules/typescript/lib/typescript.js');

function fixture({ emptyBoard = false, failAssets = false, withResultPanel = true, customResultNames = false } = {}) {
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
        convertToWorldSpaceAR(p){const r=p.clone();for(let n=this.node;n;n=n.parent){r.x+=n.position.x;r.y+=n.position.y;}return r;}
        convertToNodeSpaceAR(p){const r=p.clone();for(let n=this.node;n;n=n.parent){r.x-=n.position.x;r.y-=n.position.y;}return r;}
    }
    class Sprite extends Component {}
    Sprite.SizeMode={CUSTOM:0};Sprite.Type={FILLED:3};Sprite.FillType={HORIZONTAL:0};
    class SpriteFrame {constructor(name){this.name=name;}}
    class Label extends Component {constructor(){super();this.string='';}}
    Label.HorizontalAlign={CENTER:1};Label.VerticalAlign={CENTER:1};
    class Graphics extends Component {clear(){}rect(){}roundRect(){}fill(){}moveTo(){}lineTo(){}stroke(){}}
    class BlockInputEvents extends Component {}
    class Color {constructor(r,g,b,a){Object.assign(this,{r,g,b,a});}}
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
        Component,Node,Vec3,UITransform,Sprite,SpriteFrame,Label,Graphics,BlockInputEvents,Color,Layout,Prefab,
        Layers:{Enum:{UI_2D:33554432}},instantiate:prefab=>prefab.create(),
        Tween:{stopAllByTarget(target){stoppedTweenTargets.push(target);}},
        tween:target=>{const steps=[];const chain={to(seconds,value){steps.push({seconds,value});return chain;},start(){tweenCalls.push({target,steps});Object.assign(target,steps[steps.length-1].value);return chain;}};return chain;},
        resources:{load(resourcePath,Type,callback){queueMicrotask(()=>{
            if(failAssets)return callback(new Error('Test asset load failure'));
            callback(null,Type===Prefab?new Prefab(makeTile):new SpriteFrame(resourcePath));
        });}},
    };
    const cache=new Map();
    function load(name){
        if(cache.has(name))return cache.get(name).exports;
        const source=fs.readFileSync(path.join(__dirname,'../assets/scripts',name+'.ts'),'utf8');
        const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS,experimentalDecorators:true}}).outputText;
        const module={exports:{}};cache.set(name,module);
        vm.runInNewContext(compiled,{module,exports:module.exports,require:request=>request==='cc'?cocos:load(request.replace('./','')),console:{error(){}},Map,Math,Number,Promise,Error});
        return module.exports;
    }
    const root=createNode('GameRoot',null,720,1280);
    const hud=createNode('HUD',root);
    const timer=createNode('TimerLabel',hud).addComponent(Label);
    const pairs=createNode('PairsLabel',hud).addComponent(Label);
    const instruction=createNode('InstructionLabel',root).addComponent(Label);
    const track=createNode('ProgressTrack',hud);
    createNode('ProgressFill',track).addComponent(Sprite);
    const board=createNode('Board',root,620,620);board.addComponent(Layout);
    if(!emptyBoard)for(let i=0;i<36;i++)board.addChild(makeTile());
    createNode('Effects',root);createNode('NiceMatch',root);
    createNode('HintButton',root);createNode('ShuffeButton',root);
    let resultPanel=null,resultCard=null,resultTitle=null,resultMessage=null,restartButton=null;
    if(withResultPanel){
        resultPanel=createNode(customResultNames?'MyResult':'ResulePanel',root,680,1200);
        resultPanel.setPosition(12,24,0);
        resultCard=createNode(customResultNames?'Window':'Card',resultPanel,540,310);
        resultCard.addComponent(Sprite);
        resultTitle=createNode(customResultNames?'Heading':'Title',resultCard).addComponent(Label);
        resultMessage=createNode(customResultNames?'Description':'Message',resultCard).addComponent(Label);
        restartButton=createNode(customResultNames?'Again':'RestartButton',resultCard,240,64);
    }
    const {GameController}=load('GameController');
    const controller=root.addComponent(GameController);
    if(customResultNames){
        controller.resultPanel=resultPanel;controller.resultTitle=resultTitle;
        controller.resultMessage=resultMessage;controller.restartButton=restartButton;
    }
    return {
        controller,root,board,timer,pairs,instruction,resultPanel,resultCard,resultTitle,resultMessage,restartButton,tweenCalls,stoppedTweenTargets,rules:load('LinkRules'),
        click:cell=>board.children[cell.row*6+cell.col].emit('touchend'),
        flushMatch(){const pending=controller.pending.filter(item=>item.delay===0.2);controller.pending=controller.pending.filter(item=>item.delay!==0.2);pending.forEach(item=>item.fn.call(controller));},
        clickHint(){root.getChildByName('HintButton').emit('touchend');},
        clickShuffle(){root.getChildByName('ShuffeButton').emit('touchend');},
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
    assert.equal(f.resultTitle.string,'TIME IS UP');assert.match(f.resultMessage.string,/18 pairs left/);
    assert.deepEqual({x:f.resultPanel.position.x,y:f.resultPanel.position.y,panelChildren:f.resultPanel.children.length,cardChildren:f.resultCard.children.length,components:f.resultPanel.components.size},original);
    f.restartButton.emit('touchend');assert.equal(f.controller.state,'playing');assert.equal(f.resultPanel.active,false);
});
test('an unfinished result UI does not prevent playing or finishing a round',async()=>{
    const f=fixture({withResultPanel:false});await f.controller.start();
    assert.equal(f.controller.state,'playing');f.controller.update(46);
    assert.equal(f.controller.state,'lost');assert.equal(f.instruction.string,'TIME IS UP');
    assert.equal(f.root.getChildByName('ResultPanel'),null);
    f.controller.restart();assert.equal(f.controller.state,'playing');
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
