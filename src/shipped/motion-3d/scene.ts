// The project contains only trusted code. Brand artwork crosses into Godot as pixels.
export const scene = `[gd_scene format=3]
[ext_resource type="Script" path="res://main.gd" id="1"]
[node name="Stage" type="Node2D"]
script = ExtResource("1")
`;

export const script = `extends Node2D
var frame = 0
var cfg
var material_fx = ShaderMaterial.new()

func _ready():
    DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_MINIMIZED)
    get_viewport().transparent_bg = true
    cfg = JSON.parse_string(FileAccess.get_file_as_string("res://settings.json"))
    var image = Image.load_from_file("res://logo.png")
    var bounds = image.get_used_rect()
    if bounds.has_area() == false:
        push_error("The logo is empty")
        get_tree().quit(2)
        return
    image = image.get_region(bounds)
    var stage = ColorRect.new()
    stage.size = Vector2(cfg.width, cfg.height)
    var shader = Shader.new()
    shader.code = """
shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D mark : source_color, filter_linear, repeat_disable;
uniform vec4 accent : source_color;
uniform float angle;
uniform float depth;
uniform float glow;
uniform float orbit;
uniform float sparks;
uniform float reflection;
uniform float sweep;
uniform float progress;
uniform float reveal;

uniform vec2 size_px;
float hash(vec2 p) { return fract(sin(dot(p,vec2(41.7,289.1)))*4375.5); }
vec4 logo(vec2 p) {
    return texture(mark,clamp((p-.5)*size_px/vec2(textureSize(mark,0))+.5,vec2(0.),vec2(1.))) * float(all(lessThan(abs(p-.5)*size_px,vec2(textureSize(mark,0))*.5)));
}
void fragment() {
    vec2 p = UV-.5;
    float t = progress;
    float yaw = radians(angle)*(1.-.94*reveal);
    vec2 q = p*(1.15-.15*reveal);
    q.x /= cos(yaw);
    q /= 1.+q.x*sin(yaw)*.42;
    q.y -= .06*(1.-reveal);
    q += .5;
    vec2 ray = vec2(sin(yaw)+.075,-.145)*depth*min(size_px.x,size_px.y)/size_px;
    vec4 face = logo(q);
    float side = 0.;
    float shade = 0.;
    for(int i=16;i>0;i--){
        float z = float(i)/16.;
        float mask = logo(q+ray*z).a;
        side = max(side,mask);
        shade = mix(shade,1.-z*.78,mask);
    }
    float d = q.x+.14*(q.y-.5)-(t*1.95-.52);
    float hot = exp(-d*d*135.)*sweep;
    vec3 tint = accent.rgb;
    vec3 ink = mix(face.rgb,tint,hot*.64)+vec3(exp(-d*d*1900.)*.86*sweep);
    float a = face.a + side*(1.-face.a);
    vec3 rgb = ink*face.a + tint*(shade+.38*hot)*side*(1.-face.a);
    float floor_y = .5+.5*float(textureSize(mark,0).y)/size_px.y;
    float h = UV.y-floor_y;
    vec2 mirror = vec2(q.x+.0015*sin(h*380.+t*9.),q.y-2.*h-.012);
    vec4 echo = logo(mirror);
    float r = reflection*step(0.,h)*echo.a*exp(-h*15.);
    float halo = glow*(.23+hot*.14)*exp(-dot(p*vec2(3.,5.),p*vec2(3.,5.)));
    float gleam = glow*.48*exp(-abs(h)*160.-p.x*p.x*24.)*hot;
    vec2 grid = UV*size_px/min(size_px.x,size_px.y)*13.+vec2(-.34,2.)*t;
    vec2 id = floor(grid);
    float seed = hash(id);
    vec2 delta = fract(grid)-.15-.7*vec2(seed,hash(id+31.));
    float dust = step(1.-sparks,seed)*exp(-dot(delta,delta)*850.)*pow(.5+.5*sin(seed*83.+t*8.),2.);
    // A rotating crescent on a circular orbit in screen pixels.
    vec2 axis = p*size_px/min(size_px.x,size_px.y);
    float radius = .14+.18*reveal+.04*t;
    float arc = abs(length(axis)-radius);
    float phase = t*6.283-2.2;
    float rim = max(0.,dot(axis/max(.001,length(axis)),vec2(cos(phase),sin(phase))));
    float corona = orbit*(1.-smoothstep(.68,1.,t))*(.12+.88*rim*rim);
    float ring = corona*(.85*exp(-arc*470.)+.44*exp(-arc*46.)+.22*exp(-arc*12.));
    float light = clamp(halo+gleam+dust+ring,0.,1.);
    tint = mix(tint,vec3(1.),.74*corona*exp(-arc*500.));
    rgb += (1.-a)*(echo.rgb*r+tint*light*(1.-r));
    a += (1.-a)*(r+light*(1.-r));
    COLOR = vec4(rgb/max(.0001,a),a*smoothstep(0.,.14,t));
}
"""
    material_fx.shader = shader
    material_fx.set_shader_parameter("mark", ImageTexture.create_from_image(image))
    material_fx.set_shader_parameter("size_px",stage.size)
    material_fx.set_shader_parameter("accent",Color(cfg.accent))
    for key in ["angle","depth","glow","orbit","sparks","reflection","sweep"]:
        material_fx.set_shader_parameter(key,cfg[key])
    stage.material = material_fx
    add_child(stage)

func _process(_delta):
    var t = clampf(frame/(cfg.frames-1.0),0.,1.)
    material_fx.set_shader_parameter("progress",t)
    material_fx.set_shader_parameter("reveal",smoothstep(0.,cfg.settle,t))
    frame += 1
`;
