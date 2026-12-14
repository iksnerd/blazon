import {describe,expect,it} from 'vitest';
import {settings,timeoutMessage} from '../../../src/shipped/motion-3d/options.js';
import {script} from '../../../src/shipped/motion-3d/scene.js';

describe('motion-3d',()=>{
 it('draws the first flat frame visibly, so a player poster is not empty',()=>{
 expect(script).toMatch(/a\*mix\(\.4,1\.,smoothstep\(0\.,\.14,t\)\)/);
 });
 it('lets the extruded side shrink to nothing once the pose has settled',()=>{
 expect(script).toContain('float lean = 1.-reveal*reveal;');
 expect(script).toMatch(/vec2 ray = [^\n]*\*lean\*/);
 });
 it('dithers the halo by one 8-bit step, fading in with the halo',()=>{
 expect(script).toContain('(hash(FRAGCOORD.xy)-.5)/255.*min(1.,halo*255.)');
 expect(script).toMatch(/clamp\(halo\+gleam\+dust\+ring\+grain,0\.,1\.\)/);
 });
 it('starts on Eclipse with four seconds and both formats',()=>{
 const {fx,video}=settings({});
 expect(fx).toMatchObject({frames:120,orbit:1,width:1920,height:1080});
 expect(video).toMatchObject({name:'eclipse',formats:['mp4','webm']});
 });
 it('keeps explicit zero values and accepts portrait output',()=>{
 const plan=settings({preset:'studio',width:1080,height:1920,angle:0,depth:0,reflection:0,sparks:1,accent:'#00ffff',formats:['webm']});
 expect(plan.fx).toMatchObject({angle:0,depth:0,reflection:0,sparks:1,orbit:0});
 expect(plan.video.formats).toEqual(['webm']);
 });
 it('keeps the minimal preset free of background effects',()=>{
 expect(settings({preset:'minimal'}).fx).toMatchObject({orbit:0,glow:0,reflection:0,sparks:0});
 });
 it.each([{preset:'constructor'},{depth:-1},{angle:90},{glow:null},{orbit:2},{accent:'red'},{background:'#fff'},{fps:60,duration:4},{width:3840,height:2160},{videos:[]},{shader:'x'},{scale:0}])('rejects invalid settings %j',options=>{
 expect(()=>settings(options)).toThrow();
 });
 it('names the 300 second limit and what to lower when Godot times out',()=>{
 const message=timeoutMessage(240,1920,1080);
 expect(message).toContain('240 frames at 1920 x 1080');
 expect(message).toContain('300 seconds');
 expect(message).toMatch(/Lower duration or fps/);
 });
});
