shader_type spatial;
uniform float progress;
uniform vec2 light_offset;
uniform float panel_width = 1.;
uniform bool filter_highlights;
uniform int surface;
uniform int rig;
uniform float polish;
uniform float strength;
uniform vec4 base : source_color;

// Smooth card edges keep highlights stable as a bevel crosses a light.
float card(float x,float width,float blur){
    return 1.-smoothstep(width,width+blur,abs(x));
}
uniform float amount;
uniform bool assembling;
uniform vec4 pigment : source_color;
uniform vec4 accent : source_color;
uniform float metal;
uniform float rough;
varying vec3 local_point;
varying float brush_position;
void vertex(){
    local_point=VERTEX;
    // The GLB scale fits the artwork to the stage regardless of SVG units.
    brush_position=VERTEX.x*length(MODEL_MATRIX[0].xyz);
}
void fragment(){
    // Evaluate the reflection footprint before the reveal discards pixels.
    vec3 ray=reflect(-VIEW,NORMAL);
    float aa=length(fwidth(ray));
    float heat=0.;
    if (assembling && progress < .72){
        vec3 cell=floor(local_point*3.);
        float grain=fract(sin(dot(cell,vec3(12.99,78.233,37.719)))*43758.54);
        float front=(progress-.5)/.22;
        float threshold=.72*SCREEN_UV.x+.28*grain;
        if(front<threshold) discard;
        // Let the last hot cells cool before the reveal branch ends.
        heat=(1.-smoothstep(.0,.14,front-threshold))*(1.-smoothstep(.64,.72,progress));
    }
    float fres=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.);
    float x=SCREEN_UV.x+SCREEN_UV.y*.18;
    float phase=x*3.2+fres*2.-progress*3.5;
    vec3 film=.5+.5*cos(vec3(0.,2.094,4.189)+phase);
    film=mix(vec3(.55),film,.54);
    film=mix(film,accent.rgb,.25);
    float line=exp(-abs(x-progress*1.6+.15)*26.);
    ALBEDO=pigment.rgb*mix(vec3(1.),film,amount*.68);
    METALLIC=metal;
    ROUGHNESS=rough;
    EMISSION=amount*(film*(.065+fres*.33)+vec3(line*.34))+accent.rgb*heat*1.7;

    if(surface!=0){

        float blur=mix(.14,.016,polish);
        // Filter thin reflections over the pixel footprint without smearing the silhouette.
        float footprint=filter_highlights ? min(.12,aa*1.5) : 0.;
        blur=max(blur,footprint);
        if(surface==3) blur=max(blur,aa*1.5);
        float u=ray.x+.35*ray.y-light_offset.x;
        float v=ray.y-.22*ray.x-light_offset.y+.047*sin(progress*4.2);
        float travel=mix(-.83,.77,smoothstep(.0,1.,progress));
        float stripe=card(u-travel,.028*panel_width,blur+.065);
        float ceiling=smoothstep(-.012,.025+blur,v+.015);
        float horizon=card(v+.017,.006,max(blur*.42,footprint));
        vec3 cool=vec3(.69,.82,1.);
        vec3 warm=vec3(1.,.86,.68);
        if(rig==2){
            warm=mix(warm,accent.rgb,.8);
            cool=vec3(.27,.65,1.);
        }
        float ceiling_gain=rig==3?.37:1.;
        vec3 cards=cool*(.035+ceiling*ceiling_gain*(.27+.54*exp(-abs(v-.09)*6.)));
        cards+=warm*(horizon*.7+card(v+.21,.022,blur)*.55);
        cards+=vec3(.9,.95,1.)*stripe*1.25;
        cards+=cool*card(u+.58,.038*panel_width,blur)*.7+warm*card(u-.51,.05*panel_width,blur);
        vec3 sheen=cards*strength;
        float face=clamp(dot(NORMAL,VIEW),0.,1.);
        // Metallic surfaces use broad reflected panels and a moving strip.
        if(surface==1){
            ALBEDO=vec3(.16,.18,.22);
            METALLIC=1.;
            ROUGHNESS=.28-.23*polish;
            EMISSION=sheen*(.78+.25*fres)+cool*.082*strength;
        }else if(surface==2){
            float y=local_point.y;
            float grain=sin(y*6.2+sin(y*1.8))*.5+sin(y*14.1)*.28+sin(y*34.7)*.22;
            grain*=1.-smoothstep(.085,.44,fwidth(y));
            ALBEDO=vec3(.44,.47,.52)*(.9+.20*grain);
            METALLIC=.88;
            ROUGHNESS=.56-.29*polish+.045*grain;
            EMISSION=(sheen*.36+vec3(.12,.13,.15)*strength)*(.92+.27*grain);
        }else if(surface==3){
            float flow=sin(9.*u+progress*4.+sin(13.*v))+sin(19.*v-progress*3.);
            flow*=1.-smoothstep(.05,.25,aa);
            float ribbon=card(v+.058*flow-.07,.006,.12);
            vec3 gold=vec3(1.,.395,.05);
            ALBEDO=gold*.44;
            METALLIC=1.;
            ROUGHNESS=clamp(.32-.23*polish+aa*.5,.06,.6);
            EMISSION=mix(gold,vec3(1.,.72,.34),fres*.45)*(sheen*.72+.105*strength)+strength*ribbon*vec3(.86,.43,.09);
        }else if(surface==4){
            // Opaque optical approximation keeps the particle dissolve depth-tested.
            vec2 bent=SCREEN_UV-.5+NORMAL.xy*.09;
            float pool=exp(-dot(bent*vec2(2.,3.),bent*vec2(2.,3.)));
            float caustic=card(bent.x+.52*bent.y-.45*travel,.003,.055);
            float spread=max(.019,footprint);
            vec3 dispersion=vec3(card(v-.036,.003,spread),card(v-.023,.003,spread),card(v-.012,.003,spread));
            vec3 transmission=base.rgb+strength*pool*mix(cool,accent.rgb,.36)*(.058+.22*caustic);
            float rim=pow(1.-face,1.3);
            ALBEDO=vec3(.018,.035,.045);
            METALLIC=.16;
            ROUGHNESS=.31-.24*polish;
            EMISSION=transmission+sheen*(.065+rim*1.6)+strength*(cool*(rim*1.28+.055*stripe)+dispersion*.19);
        }else if(surface==6){
            // Glazed porcelain. A wide, soft key over a warm dielectric base.
            ALBEDO=vec3(.68,.65,.60);
            METALLIC=0.;
            SPECULAR=.6;
            ROUGHNESS=.39-.26*polish;
            EMISSION=sheen*(.08+.2*fres)+cool*.035*strength;
        }else if(surface==7){
            // Obsidian keeps the broad faces dark and catches light at grazing angles.
            ALBEDO=vec3(.008,.009,.016);
            METALLIC=0.;
            SPECULAR=.72;
            ROUGHNESS=clamp(.36-.32*polish+aa*.35,.04,.5);
            EMISSION=sheen*(.075+.9*pow(1.-face,2.))+cool*strength*.08*fres;
        }else if(surface==8){
            float fade=1.-smoothstep(.05,.3,aa);
            vec3 nacre=.5+.5*cos(vec3(0.,2.094,4.189)+fres*5.+u*3.);
            nacre=mix(vec3(.8),nacre,.72*fade);
            ALBEDO=vec3(.46,.45,.5)*nacre;
            METALLIC=.14;
            SPECULAR=.6;
            ROUGHNESS=.40-.24*polish;
            EMISSION=sheen*.14+nacre*strength*(.03+.2*fres);
        }else if(surface==9){
            // Attenuate fine brushing when a pixel spans most of a groove.
            float phase_x=brush_position*113.;
            float brushed=(.65*sin(phase_x)+.35*sin(.61*phase_x))*(1.-smoothstep(.8,3.14,fwidth(phase_x)));
            ALBEDO=vec3(.21,.195,.18)*(.95+.1*brushed);
            METALLIC=1.;
            ROUGHNESS=.56-.24*polish+.025*brushed;
            EMISSION=sheen*.29*vec3(1.,.96,.89)+vec3(.025,.023,.02)*strength;
        }else{
            ALBEDO=accent.rgb*.11;
            METALLIC=.18;
            ROUGHNESS=.48-.25*polish;
            float pulse=.93+.07*sin(6.283*progress);
            EMISSION=strength*pulse*(accent.rgb*(1.9*face+.22)+vec3(.32)*stripe*face+.5*fres*accent.rgb);
        }
        EMISSION+=accent.rgb*heat*1.7;
    }
}
