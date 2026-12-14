extends CanvasLayer

const GOLD := Color("#ffb275")
const INK := Color("#10141b")
var frames:=240
var hero:=192
var timeline := HSlider.new()
var playing := true
var index := 0
var fraction := 0.0
var status := Label.new()
var play := Button.new()
var save := Button.new()
var sliders := {}
var swatches := {}
const RESOLUTIONS := ["720p","1080p","uhd"]
const QUALITY := ["draft","studio","ultra"]
const QUALITY_NOTES := ["Fast preview · 2× MSAA","Filtered highlights · 4× MSAA","2× supersampling · Higher GPU load"]
var quality_note:Label
var jump:=Button.new()
var zoom:=Button.new()
var compare:=Button.new()
var detail:=ShaderMaterial.new()
var centre:=Vector2(.5,.5)
const RATES := [60,30]
const CHOICES := ["material","lighting"]
var segments := {}
var ui_scale := 1.0
var display_scale := 1.0
var meter := ProgressBar.new()
var initial: Dictionary
var cfg: Dictionary

func box(color: Color, radius: int, margin: int = 0):
    var style := StyleBoxFlat.new()
    style.bg_color=color
    style.set_corner_radius_all(radius)
    style.set_content_margin_all(margin)
    return style

func label_for(value, size, color=Color("#ecf1f8")):
    var label := Label.new()
    label.text=value
    label.add_theme_font_size_override("font_size",size)
    label.add_theme_color_override("font_color",color)
    return label

func button(control, text, width, action, primary=false):
    control.text=text
    control.custom_minimum_size=Vector2(width,44)
    control.add_theme_stylebox_override("normal",box(GOLD if primary else Color("#28313e"),7,8))
    control.add_theme_stylebox_override("hover",box(Color("#ffd0a9") if primary else Color("#3d495b"),7,8))
    for state in ["font_color","font_hover_color"]:
        control.add_theme_color_override(state,INK if primary else Color.WHITE)
    if action!=null:
        control.pressed.connect(action)
    return control

func style_slider(slider):
    slider.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    slider.custom_minimum_size.y=32
    slider.add_theme_stylebox_override("slider",box(Color("#384250"),6,6))
    for state in ["grabber_area","grabber_area_highlight"]:
        slider.add_theme_stylebox_override(state,box(GOLD,6,6))

func toggle():
    playing=not playing
    play.text="Pause" if playing else "Play"

func seek(value):
    if playing:
        toggle()
    index=clampi(roundi(value),0,frames-1)
    fraction=0.
    timeline.set_value_no_signal(index)

func _input(event):
    if not event is InputEventKey or not event.pressed:
        return
    var focus=get_viewport().gui_get_focus_owner()
    if focus is LineEdit and not (event.keycode==KEY_S and event.is_command_or_control_pressed()):
        return
    if focus is BaseButton and event.keycode in [KEY_SPACE,KEY_LEFT,KEY_RIGHT,KEY_HOME,KEY_END]:
        return
    if event.keycode==KEY_SPACE:
        if not event.echo:
            toggle()
    elif event.keycode==KEY_S and event.is_command_or_control_pressed():
        save_settings()
    elif focus is HSlider and focus!=timeline:
        return
    else:
        var step=10 if event.shift_pressed else 1
        match event.keycode:
            KEY_LEFT: seek(index-step)
            KEY_RIGHT: seek(index+step)
            KEY_HOME: seek(0)
            KEY_END: seek(frames-1)
            _: return
    get_viewport().set_input_as_handled()

func save_settings():
    if save.disabled:
        return
    var focus=get_viewport().gui_get_focus_owner()
    if focus is LineEdit:
        focus.release_focus()
    cfg.saveId=Time.get_ticks_usec()
    var file=FileAccess.open("res://edited.tmp",FileAccess.WRITE)
    if not file:
        save.text="Save failed"
        return
    file.store_string(JSON.stringify(cfg,"  "))
    file.close()
    if DirAccess.rename_absolute("res://edited.tmp","res://edited.json")!=OK:
        save.text="Save failed"
        return
    save.disabled=true
    save.text="Saving…"

func receive_save():
    if not save.disabled or not FileAccess.file_exists("res://saved.json"):
        return
    var reply=JSON.parse_string(FileAccess.get_file_as_string("res://saved.json"))
    if reply.id!=cfg.saveId:
        return
    save.disabled=false
    if not reply.ok:
        save.text="Save failed"
        notify(reply.message)
    elif save.text=="Saving…":
        save.text="Saved"

# One row of buttons for a short list: every option is on screen, the chosen one is filled, and the arrow keys move between
# them with Space or Enter to choose. A popup list hid both the options and the choice.
func segmented(parent, field, options, labels, columns, action):
    var grid:=GridContainer.new()
    grid.columns=columns
    grid.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    grid.add_theme_constant_override("h_separation",4)
    grid.add_theme_constant_override("v_separation",4)
    parent.add_child(grid)
    var buttons:=[]
    for i in options.size():
        var option:=Button.new()
        option.text=labels.get(options[i],str(options[i]).capitalize())
        option.toggle_mode=true
        option.custom_minimum_size=Vector2(0,44)
        option.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        option.clip_text=true
        option.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
        option.tooltip_text=option.text
        option.add_theme_font_size_override("font_size",16)
        option.add_theme_stylebox_override("normal",box(Color("#28313e"),7,6))
        option.add_theme_stylebox_override("hover",box(Color("#3d495b"),7,6))
        option.add_theme_stylebox_override("focus",ring(Color.WHITE,false))
        for state in ["pressed","hover_pressed"]:
            option.add_theme_stylebox_override(state,box(GOLD,7,6))
        for state in ["font_pressed_color","font_hover_pressed_color"]:
            option.add_theme_color_override(state,INK)
        option.pressed.connect(func():
            mark(field,i)
            action.call(i))
        grid.add_child(option)
        buttons.append(option)
    segments[field]=buttons

func mark(field, selected):
    for i in segments[field].size():
        segments[field][i].set_pressed_no_signal(i==selected)

func picked(field):
    for i in segments[field].size():
        if segments[field][i].button_pressed:
            return i
    return 0

func choose(field, options, selected):
    cfg[field]=options[selected]
    select_card(null)
    save.text="Save settings"

func section(title):
    var group:=VBoxContainer.new()
    group.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    group.size_flags_vertical=Control.SIZE_FILL
    group.add_theme_constant_override("separation",5)
    var heading=label_for(title.to_upper(),14,GOLD)
    group.add_child(heading)
    groups[title]=group
    return group

func change_look(selected):
    if operation!="" or cfg.lookNames[selected]==cfg.look:
        mark("look",cfg.lookNames.find(cfg.look))
        return
    submit({"action":"look","name":cfg.lookNames[selected],"edited":cfg})

func swatch(parent, field, title):
    parent.add_child(label_for(title,17))
    var pick:=ColorPickerButton.new()
    pick.custom_minimum_size=Vector2(64,44)
    pick.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    pick.edit_alpha=false
    pick.color=Color(cfg[field])
    pick.tooltip_text=title+" color"
    pick.color_changed.connect(func(color):
        set_color(field,color)
        select_card(null))
    swatches[field]=pick
    parent.add_child(pick)

func set_color(field, color):
    cfg[field]="#"+color.to_html(false)
    for card in cards:
        var scene=card.get_meta("stage")
        scene.cfg[field]=cfg[field]
        scene._process(0.)
        scene.get_viewport().render_target_update_mode=SubViewport.UPDATE_ONCE
    save.text="Save settings"

func reset():
    environment_toggle.button_pressed=initial.studio.get("enabled",false)
    for field in initial.studio:
        if sliders.has(field):
            sliders[field].value=initial.studio[field]
    apply_look(initial)
    select_card(null)

func apply_look(values):
    for field in CHOICES:
        var options=cfg.materials if field=="material" else cfg.rigs
        cfg[field]=values[field]
        mark(field,options.find(cfg[field]))
    save.text="Save settings"
    for field in sliders:
        if values.has(field):
            sliders[field].value=values[field]
    for field in swatches:
        if values.has(field):
            swatches[field].color=Color(values[field])
            set_color(field,swatches[field].color)

func parameter(parent, spec, environment=false):
    var field=spec[0]
    var column := VBoxContainer.new()
    column.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    parent.add_child(column)
    var heading := HBoxContainer.new()
    column.add_child(heading)
    var title=label_for(spec[1],17)
    title.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    heading.add_child(title)
    var value_label:=SpinBox.new()
    value_label.custom_minimum_size=Vector2(96,36)
    value_label.get_line_edit().add_theme_font_size_override("font_size",17)
    value_label.get_line_edit().add_theme_color_override("font_color",GOLD)
    value_label.get_line_edit().select_all_on_focus=true
    heading.add_child(value_label)
    var slider:=HSlider.new()
    style_slider(slider)
    slider.min_value=spec[2]
    slider.max_value=spec[3]
    slider.step=0.01 if spec[4]<1 else 1
    slider.value=cfg.studio[field] if environment else cfg[field]
    slider.share(value_label)
    slider.set_meta("numeric",value_label)
    slider.tooltip_text=spec[1]
    slider.value_changed.connect(func(value):
        if environment:
            cfg.studio[field]=value
            preview.studio.tune(cfg.studio)
        else:
            cfg[field]=value
        select_card(null)
        save.text="Save settings")
    sliders[field]=slider
    column.add_child(slider)

var preview
var cards := []

func select_card(active):
    for card in cards:
        card.set_pressed_no_signal(card==active)

func ring(color, filled):
    var style=box(Color("#344254"),6)
    style.draw_center=filled
    style.set_border_width_all(2)
    style.border_color=color
    return style

func mount_stage(parent, dimensions, settings, thumbnail=false):
    var container:=SubViewportContainer.new()
    parent.add_child(container)
    container.custom_minimum_size=dimensions
    var viewport:=SubViewport.new()
    viewport.size=dimensions
    viewport.own_world_3d=true
    container.add_child(viewport)
    var scene=load("res://stage.gd").new()
    scene.cfg=settings
    scene.still=thumbnail
    scene.frame=hero if thumbnail else 0
    viewport.add_child(scene)
    if thumbnail:
        viewport.render_target_update_mode=SubViewport.UPDATE_ONCE
        scene.set_process(false)
        scene._process(0.)
        container.mouse_filter=Control.MOUSE_FILTER_IGNORE
    return scene

func choose_quality(i):
    if operation!="":
        mark("quality",QUALITY.find(cfg.quality))
        return
    cfg.quality=QUALITY[i]
    quality_note.text=QUALITY_NOTES[i]
    preview.apply_quality()
    show_export()
    save.text="Save settings"

# A crop of the rendered texture. Neither the camera nor the saved shot changes.
func set_detail(enabled, point=Vector2(.5,.5)):
    zoom.set_pressed_no_signal(enabled)
    zoom.text="Fit" if enabled else "2×"
    screen.material=detail if enabled else null
    screen.mouse_default_cursor_shape=Control.CURSOR_DRAG if enabled else Control.CURSOR_CROSS
    centre=point.clamp(Vector2(.25,.25),Vector2(.75,.75))
    detail.set_shader_parameter("centre",centre)

func inspect_image(event):
    if event is InputEventMouseMotion and event.shift_pressed and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
        sliders.lightYaw.value+=event.relative.x/screen.size.x*180.
        sliders.lightPitch.value-=event.relative.y/screen.size.y*120.
    elif event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.double_click and event.pressed:
        set_detail(not zoom.button_pressed,event.position/screen.size)
    elif zoom.button_pressed and event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
        set_detail(true,centre-event.relative/screen.size*.5)

func _ready():
    cfg=JSON.parse_string(FileAccess.get_file_as_string("res://settings.json"))
    cfg.studio.merge(preload("res://studio_lighting.gd").DEFAULTS)
    initial=cfg.duplicate(true)
    set_rate(int(cfg.fps))
    get_window().content_scale_size=Vector2i.ZERO
    get_window().content_scale_mode=Window.CONTENT_SCALE_MODE_DISABLED
    get_window().content_scale_aspect=Window.CONTENT_SCALE_ASPECT_KEEP
    # A high-density display gives Godot a window in device pixels: without a scale the editor opens at half size with text
    # that cannot be read. The smoke run stays at 1 so its capture has a known size, unless it names a window.
    display_scale=1. if cfg.smoke else DisplayServer.screen_get_scale()
    ui_scale=display_scale
    var opened=get_window().size==Vector2i(1280,720)
    var wanted=Vector2(1280,720)
    if cfg.get("window","")!="":
        var parts=cfg.window.split("@")
        display_scale=float(parts[1]) if parts.size()>1 else 1.
        ui_scale=display_scale
        wanted=Vector2(float(parts[0].get_slice("x",0)),float(parts[0].get_slice("x",1)))
        opened=true
    get_window().content_scale_factor=ui_scale
    get_window().min_size=Vector2i(720,420)
    if opened and (ui_scale!=1. or cfg.get("window","")!=""):
        var target=Vector2i(wanted*ui_scale)
        if not cfg.smoke:
            var area=DisplayServer.screen_get_usable_rect(get_window().current_screen)
            target=Vector2i(mini(target.x,area.size.x),mini(target.y,area.size.y))
            get_window().position=area.position+(area.size-target)/2
        get_window().size=target
    var bg:=ColorRect.new()
    add_child(bg)
    bg.color=Color("#090c12")
    bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    setup_bar()
    add_child(stack)
    # The preview is a texture of its own viewport, so it can be drawn at the display's density while the layout stays in points.
    screen.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
    screen.stretch_mode=TextureRect.STRETCH_SCALE
    stack.add_child(screen)
    stage_view.own_world_3d=true
    stage_view.size=Vector2i(928,522)
    stage_view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
    screen.add_child(stage_view)
    preview=load("res://stage.gd").new()
    preview.cfg=cfg
    preview.frame=0
    stage_view.add_child(preview)
    screen.texture=stage_view.get_texture()
    var crop:=Shader.new()
    crop.code="shader_type canvas_item; uniform vec2 centre; void fragment(){ COLOR=texture(TEXTURE,centre+(UV-.5)*.5); }"
    detail.shader=crop
    screen.gui_input.connect(inspect_image)
    screen.mouse_default_cursor_shape=Control.CURSOR_CROSS
    screen.tooltip_text="Shift-drag to move the key light. Double-click to zoom or fit. Drag to pan at 2×."
    if cfg.get("narrow",false):
        get_window().size=Vector2i(820,680)
    add_child(panel)
    panel.add_theme_stylebox_override("panel",box(INK,0,14))
    var column:=VBoxContainer.new()
    column.add_theme_constant_override("separation",10)
    panel.add_child(column)
    title_label=label_for(cfg.title,25)
    column.add_child(title_label)
    var quick:=HBoxContainer.new()
    column.add_child(quick)
    var heading=label_for("Render quality",16,GOLD)
    heading.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    quick.add_child(heading)
    var scroll:=ScrollContainer.new()
    jump.text="Lights"
    jump.add_theme_stylebox_override("normal",box(Color("#28313e"),6,6))
    jump.add_theme_stylebox_override("hover",box(Color("#3d495b"),6,6))
    jump.tooltip_text="Jump to the lighting controls. Shift-drag the preview to aim."
    jump.pressed.connect(func():scroll.scroll_vertical=int(groups.Lighting.position.y))
    quick.add_child(jump)
    segmented(column,"quality",QUALITY,{},3,choose_quality)
    mark("quality",QUALITY.find(cfg.quality))
    quality_note=label_for(QUALITY_NOTES[picked("quality")],14,Color("#b7c5d8"))
    quality_note.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    column.add_child(quality_note)
    for i in QUALITY.size():
        segments.quality[i].tooltip_text=QUALITY_NOTES[i]+" for preview and export"
    column.add_child(scroll)
    scroll.size_flags_vertical=Control.SIZE_EXPAND_FILL
    scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
    scroll.follow_focus=true
    row.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    scroll.add_child(row)
    row.add_theme_constant_override("separation",22)
    for i in 3:
        var lane:=VBoxContainer.new()
        lane.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        lane.add_theme_constant_override("separation",18)
        row.add_child(lane)

    if cfg.has("lookNames"):
        segmented(section("Look"),"look",cfg.lookNames,{},2,change_look)
        mark("look",cfg.lookNames.find(cfg.look))
    var finish=section("Finish")
    var names={"brand":"SVG colors","gold":"Liquid gold","split":"Split light"}
    segmented(finish,"material",cfg.materials,names,2,func(i):choose("material",cfg.materials,i))
    mark("material",cfg.materials.find(cfg.material))
    for spec in [["polish","Polish",0,1,.01],["intensity","Intensity",0,2,.05]]:
        parameter(finish,spec)
    var lights=section("Lighting")
    var hint=label_for("Shift-drag the preview to aim the key light.",14,Color("#b7c5d8"))
    hint.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    lights.add_child(hint)
    segmented(lights,"lighting",cfg.rigs,names,2,func(i):choose("lighting",cfg.rigs,i))
    mark("lighting",cfg.rigs.find(cfg.lighting))
    for spec in [["lightYaw","Horizontal (°)",-90,90,1],["lightPitch","Vertical (°)",-60,60,1],["softboxWidth","Strip width",.25,4,.01],["keyEnergy","Key light",0,8,.05],["rimEnergy","Rim light",0,8,.05]]:
        parameter(lights,spec)
    var environment=section("Environment")
    environment.visible=cfg.studio.enabled
    if cfg.studio.floor:
        for spec in [["shadow","Shadow",0,1,.01],["reflection","Reflection",0,.6,.01],["floorY","Floor height",-4,-.5,.01]]:
            parameter(environment,spec,true)
    parameter(environment,["focus","Lens blur",0,1,.01],true)
    if cfg.studio.hdr!="":
        for spec in [["yaw","Sky angle (°)",-180,180,1],["drift","Sky drift (°)",-90,90,1],["exposure","Sky exposure",0,4,.01]]:
            parameter(environment,spec,true)
    var camera=section("Camera")
    for spec in [["angle","Turn (°)",-80,80,1],["dolly","Dolly",0,2,.05]]:
        parameter(camera,spec)
    var shape=section("Shape")
    for spec in [["depth","Depth",1,12,.1],["bevel","Bevel",0,.4,.01],["particles","Particles",1000,100000,1000]]:
        parameter(shape,spec)
        sliders[spec[0]].value_changed.connect(func(_value):remesh_timer.start())
        meshed[spec[0]]=cfg[spec[0]]
    # Particles exist only in the looks that draw them; switching look reloads the scene, which runs this again.
    sliders.particles.get_parent().visible=cfg.particles>0
    add_child(remesh_timer)
    remesh_timer.one_shot=true
    remesh_timer.timeout.connect(remesh)
    var effects=section("Effects")
    for spec in [["iridescence","Iridescence",0,1,.01],["mist","Mist",0,1,.01]]:
        parameter(effects,spec)
    effects.add_child(label_for("Particles: %d. Choose the Genesis look for a particle reveal." % int(cfg.particles) if cfg.particles>0 else "Particles: off. Choose the Genesis look for a particle reveal.",14,Color("#9aa6b8")))
    effects.get_child(effects.get_child_count()-1).autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    var colours=section("Colours")
    for spec in [["accent","Accent"],["background","Background"]]:
        var line:=HBoxContainer.new()
        line.add_theme_constant_override("separation",10)
        colours.add_child(line)
        swatch(line,spec[0],spec[1])
        line.get_child(0).size_flags_horizontal=Control.SIZE_EXPAND_FILL
    var output=section("Output")
    output.add_child(label_for("Frame rate",17))
    segmented(output,"fps",RATES,{60:"60 fps",30:"30 fps"},2,func(i):
        if operation!="":
            mark("fps",RATES.find(int(cfg.fps)))
            return
        set_rate(RATES[i])
        show_export())
    mark("fps",RATES.find(int(cfg.fps)))
    output.add_child(label_for("Resolution",17))
    segmented(output,"resolution",RESOLUTIONS,{"720p":"720p","1080p":"1080p","uhd":"4K"},3,func(i):
        if operation!="":
            mark("resolution",RESOLUTIONS.find(cfg.resolution))
            return
        cfg.resolution=RESOLUTIONS[i]
        show_export()
        save.text="Save settings")
    cfg.resolution=cfg.get("resolution","720p")
    mark("resolution",maxi(0,RESOLUTIONS.find(cfg.resolution)))
    show_export()
    actions.add_theme_constant_override("separation",10)
    column.add_child(actions)
    actions.add_child(button(Button.new(),"Reset",96,reset))
    save.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    actions.add_child(button(save,"Save settings",146,save_settings,true))
    var transport:=HBoxContainer.new()
    transport.add_theme_constant_override("separation",14)
    stack.add_child(transport)
    transport.add_child(button(play,"Pause",86,toggle))
    timeline.max_value=frames-1
    timeline.step=1
    timeline.rounded=true
    timeline.tooltip_text="Drag to pause and scrub"
    timeline.value_changed.connect(seek)
    timeline.drag_started.connect(func():seek(timeline.value))
    style_slider(timeline)
    transport.add_child(timeline)
    status.custom_minimum_size.x=176
    status.add_theme_font_size_override("font_size",17)
    transport.add_child(status)
    compare.tooltip_text="Hold to see the SVG colors under the current lights"
    transport.add_child(button(compare,"Hold SVG",98,null))
    compare.button_down.connect(func():preview.compare_svg=true)
    compare.button_up.connect(func():preview.compare_svg=false)
    get_window().focus_exited.connect(func():preview.compare_svg=false)
    zoom.toggle_mode=true
    zoom.tooltip_text="Magnify the preview only. Drag to pan."
    transport.add_child(button(zoom,"2×",52,func():set_detail(zoom.button_pressed)))
    gallery.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    gallery.add_theme_constant_override("separation",8)
    stack.add_child(strip)
    strip.follow_focus=true
    strip.vertical_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
    strip.custom_minimum_size.y=122
    strip.add_child(gallery)
    for look in cfg.looks:
        var card:=Button.new()
        card.custom_minimum_size=Vector2(148,120)
        card.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        gallery.add_child(card)
        cards.append(card)
        card.add_theme_stylebox_override("normal",box(Color("#202732"),6,0))
        var style=box(Color("#424b59"),6,0)
        card.add_theme_stylebox_override("hover",style)
        var face:=VBoxContainer.new()
        card.add_child(face)
        face.position=Vector2(2,2)
        face.mouse_filter=Control.MOUSE_FILTER_IGNORE
        card.toggle_mode=true
        card.accessibility_name=look.label
        card.add_theme_stylebox_override("focus",ring(Color.WHITE,false))
        for state in ["pressed","hover_pressed"]:
            card.add_theme_stylebox_override(state,ring(GOLD,true))
        card.tooltip_text=look.label
        var snapshot=cfg.merged(look.values,true)
        card.set_meta("stage",mount_stage(face,Vector2i(144,81),snapshot,true))
        var caption=label_for(look.label,15)
        caption.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
        caption.mouse_filter=Control.MOUSE_FILTER_IGNORE
        face.add_child(caption)
        card.pressed.connect(func():
            apply_look(look.values)
            seek(hero)
            select_card(card))
    get_viewport().size_changed.connect(layout)
    layout()
    # Once more when the controls know their minimum sizes: a size set before that is held at the larger first guess.
    call_deferred("layout")
    if cfg.get("walkthrough","")!="":
        call_deferred("walkthrough")
    elif cfg.smoke:
        call_deferred("exercise")

func exercise():
    await get_tree().process_frame
    if inspector_toggle.visible:
        inspector_toggle.button_pressed=true
        layout()
        await get_tree().process_frame
    click_center(segments.quality[2])
    assert(cfg.quality=="ultra" and stage_view.scaling_3d_scale==2.)
    click_center(segments.quality[0])
    assert(cfg.quality=="draft" and stage_view.scaling_3d_scale==1. and stage_view.msaa_3d==Viewport.MSAA_2X)
    click_center(segments.quality[1])
    assert(cfg.quality=="studio" and stage_view.msaa_3d==Viewport.MSAA_4X)
    click_center(zoom)
    assert(screen.material==detail)
    var drag:=InputEventMouseMotion.new()
    drag.button_mask=MOUSE_BUTTON_MASK_LEFT
    drag.relative=screen.size
    inspect_image(drag)
    assert(centre==Vector2(.25,.25))
    drag.shift_pressed=true
    drag.relative=screen.size*.25
    inspect_image(drag)
    assert(cfg.lightYaw==45 and cfg.lightPitch==-30 and centre==Vector2(.25,.25))
    sliders.lightYaw.value=initial.lightYaw
    sliders.lightPitch.value=initial.lightPitch
    click_center(zoom)
    assert(screen.material==null)
    click_center(timeline)
    assert(not playing and abs(index-frames/2)<=1)
    timeline.value=75
    assert(not playing and index==75)
    var original_rate=int(cfg.fps)
    seek(hero)
    set_rate(30 if original_rate==60 else 60)
    assert(index==hero and frames==cfg.fps*4 and timeline.max_value==frames-1)
    set_rate(original_rate)
    seek(75)
    for key in [KEY_LEFT,KEY_RIGHT,KEY_SPACE,KEY_SPACE]:
        var event=InputEventKey.new()
        event.keycode=key
        event.pressed=true
        get_viewport().push_input(event,true)
        if key==KEY_LEFT:
            assert(index==74)
    assert(not playing and index==75)
    click_center(cards[2])
    for field in cfg.looks[2].values:
        assert(cfg[field]==cfg.looks[2].values[field] if field in CHOICES else is_equal_approx(cfg[field],cfg.looks[2].values[field]))
    save_settings()
    while save.disabled:
        await get_tree().process_frame
    assert(save.text=="Saved")
    var saved=JSON.parse_string(FileAccess.get_file_as_string(cfg.output.path_join("resolved.json")))
    assert(saved.quality=="studio")
    compare.button_down.emit()
    assert(preview.compare_svg and cfg.material=="gold")
    compare.button_up.emit()
    assert(not preview.compare_svg)
    assert(saved.material=="gold" and saved.angle==cfg.angle)
    assert(cfg.material=="gold" and index==hero)
    sliders.angle.value=12
    sliders.dolly.value=1
    segments.material[1].pressed.emit()
    segments.lighting[2].pressed.emit()
    assert(segments.material[1].button_pressed and not segments.material[0].button_pressed)
    assert(cfg.material=="chrome" and cfg.lighting=="split")
    reset()
    assert(cfg.material==initial.material and cfg.lighting==initial.lighting)
    assert(cfg.angle==initial.angle and is_equal_approx(cfg.dolly,initial.dolly))
    cards[0].grab_focus()
    press_key(KEY_RIGHT)
    assert(cards[1].has_focus() and index==hero)
    press_key(KEY_SPACE)
    assert(cards[1].button_pressed and cfg.material=="brushed" and not playing)
    reset()
    assert(not cards[1].button_pressed)
    segments.material[0].grab_focus()
    press_key(KEY_RIGHT)
    assert(segments.material[1].has_focus() and cfg.material==initial.material)
    press_key(KEY_SPACE)
    assert(cfg.material==cfg.materials[1] and picked("material")==1)
    reset()
    assert(picked("material")==cfg.materials.find(initial.material))
    assert(panel.size.x<=get_viewport().get_visible_rect().size.x and panel.get_global_rect().end.x<=get_viewport().get_visible_rect().size.x+1.)
    assert(save.get_global_rect().end.y<=get_viewport().get_visible_rect().size.y)
    var numeric=sliders.angle.get_meta("numeric")
    numeric.get_line_edit().text="33"
    numeric.apply()
    assert(sliders.angle.value==33)
    save.pressed.emit()
    assert(cfg.angle==33)
    while save.disabled:
        await get_tree().process_frame
    assert(save.text=="Saved")
    get_tree().quit()

func advance(delta):
    if playing:
        fraction+=delta*cfg.fps
        var steps=floori(fraction)
        fraction-=steps
        index=(index+steps)%frames
        timeline.set_value_no_signal(index)
    status.text="%03d / %d    %.2f s" % [index+1,frames,index/float(cfg.fps)] if status.custom_minimum_size.x>100 else "%.2f s" % (index/float(cfg.fps))
    return index

func _process(delta):
    receive_save()
    receive()
    preview.frame=advance(delta)
    if cfg.smoke:
        preview._process(delta)
        RenderingServer.force_draw(false)
        if not cfg.get("walkthrough",""):
            capture()

func click_center(control):
    var bounds=control.get_global_rect()
    for pressed in [true,false]:
        var pointer=InputEventMouseButton.new()
        pointer.position=bounds.get_center()
        pointer.global_position=pointer.position
        pointer.button_index=MOUSE_BUTTON_LEFT
        pointer.pressed=pressed
        get_viewport().push_input(pointer,true)

func press_key(code):
    for down in [true,false]:
        var event:=InputEventKey.new()
        event.keycode=code
        event.pressed=down
        get_viewport().push_input(event,true)

var row:=HBoxContainer.new()
var groups := {}
var lanes := 0
# Which groups share a column of the inspector, for one, two and three columns of about the same height.
const LANES := {1:[["Look","Finish","Lighting","Environment","Camera","Shape","Effects","Colours","Output"]],2:[["Look","Camera","Shape","Effects","Output"],["Finish","Lighting","Environment","Colours"]],3:[["Look","Camera","Shape","Colours"],["Finish","Lighting"],["Environment","Effects","Output"]]}
var gallery:=HBoxContainer.new()
var actions:=HBoxContainer.new()
var title_label:Label
var stack:=VBoxContainer.new()
var screen:=TextureRect.new()
var stage_view:=SubViewport.new()
var panel:=PanelContainer.new()
var strip:=ScrollContainer.new()
var bar:=HBoxContainer.new()
var notice:=Label.new()
var export_button:=Button.new()
var browse:=Button.new()
var environment_toggle:=CheckButton.new()
var inspector_toggle:=Button.new()
var operation:=""
var progress:=0.
var remesh_timer:=Timer.new()
# The depth, bevel and particle count of the mesh on screen: what the sliders go back to when a rebuild fails.
var meshed := {}

# The tile size and the preview height that fit a column `width` wide when `reserve` points below stay free.
func fit(width, tall, reserve, has_strip):
    var tile_width=clampi(floori((width-40.)/6.),104,192)
    var tile_height=roundi((tile_width-4)*9./16.)+34
    return [tile_width,tile_height,maxi(72,mini(int(width*9/16),int(tall-138-(tile_height if has_strip else 0)-reserve)))]

func layout():
    # A window too small for the display's scale (a pane of 754 x 438 pixels on a 2x display) is drawn at a smaller scale,
    # down to 1, so the preview keeps most of it.
    var pixels=Vector2(get_window().size)
    var scale=clampf(minf(pixels.x/900.,pixels.y/560.),1.,maxf(1.,display_scale))
    if not is_equal_approx(scale,ui_scale):
        ui_scale=scale
        get_window().content_scale_factor=scale
    var size=pixels/ui_scale
    # Beside the preview or under it: whichever gives the larger preview, so a tall window has no empty area under the gallery
    # and a short one keeps the inspector as a scrolling side panel.
    # Below 900 points the inspector is behind the Inspector button, so the preview keeps the width until it is asked for. A short
    # window also drops the gallery while the inspector is closed; the Look buttons in the inspector repeat it.
    var is_collapsible=size.x<900
    var is_inspector_shown=not is_collapsible or inspector_toggle.button_pressed
    var has_strip=size.y>=500 or is_inspector_shown
    var side=280. if size.x<900 else 320.
    var beside=fit(size.x-(side+32 if is_inspector_shown else 24),size.y,0,has_strip)
    var under=fit(size.x-24,size.y,300,has_strip)
    var narrow=is_inspector_shown and under[2]>beside[2]
    var width=size.x-24 if narrow or not is_inspector_shown else size.x-side-32
    var chosen=under if narrow else beside
    var tile_width=chosen[0]
    var tile_height=chosen[1]
    var height=chosen[2]
    var count=(3 if width>=900 else 2) if narrow else 1
    if count!=lanes:
        lanes=count
        for group in groups.values():
            if group.get_parent():
                group.get_parent().remove_child(group)
        for i in 3:
            row.get_child(i).visible=i<count
            if i<count:
                for title in LANES[count][i]:
                    if groups.has(title):
                        row.get_child(i).add_child(groups[title])
    title_label.visible=not narrow and size.y>=560
    status.custom_minimum_size.x=176 if width>=680 else 76
    status.visible=width>=500
    quality_note.visible=size.y>=540
    save.custom_minimum_size.x=112 if narrow else 146
    for card in cards:
        card.custom_minimum_size=Vector2(tile_width,tile_height)
        var face=card.get_child(0)
        face.scale=Vector2.ONE*((tile_width-4.)/144.)
        face.position.x=2.
        face.get_child(1).add_theme_font_size_override("font_size",clampi(roundi(15./face.scale.x),13,18))
    strip.visible=has_strip
    strip.custom_minimum_size.y=tile_height+6
    inspector_toggle.visible=is_collapsible
    panel.visible=is_inspector_shown
    var strip_height=tile_height if has_strip else 0
    screen.custom_minimum_size=Vector2(int(height*16/9),height)
    screen.size_flags_horizontal=Control.SIZE_SHRINK_CENTER
    stage_view.size=Vector2i(Vector2(int(height*16/9),height)*ui_scale)
    var used=height+strip_height+58
    # What is left beside the inspector is shared above and below the preview column.
    var spare=0. if narrow else maxf(0.,size.y-70-used)/2.
    stack.position=Vector2(12,66+spare)
    stack.size=Vector2(width,used)
    panel.position=Vector2(12,height+strip_height+130) if narrow else Vector2(size.x-side,64)
    panel.size=Vector2(width,size.y-panel.position.y-4) if narrow else Vector2(side,size.y-64)
    bar.position=Vector2(12,9)
    bar.size.x=size.x-24
    bar.get_child(0).visible=size.x>=1040
    environment_toggle.text="Floor" if size.x<1040 else "Studio light"
    export_button.custom_minimum_size.x=176 if size.x<900 else 212
    title_label.add_theme_font_size_override("font_size",20 if size.y<560 else 25)
    meter.position=Vector2(12,57)
    meter.size=Vector2(size.x-24,5)

func show_export():
    if operation=="export":
        export_button.text="Cancel   %d%%" % int(progress*100)
    else:
        export_button.text="Export  %s · %d fps" % [segments.resolution[picked("resolution")].text,cfg.fps]
    export_button.tooltip_text="Cancel render" if operation=="export" else "%s quality · %d frames · 4 seconds" % [cfg.quality.capitalize(),frames]
    meter.visible=operation=="export"
    meter.value=progress

func setup_bar():
    add_child(bar)
    bar.add_theme_constant_override("separation",10)
    bar.add_child(label_for("BLAZON   /   STUDIO",17,GOLD))
    var picker:=FileDialog.new()
    picker.access=FileDialog.ACCESS_FILESYSTEM
    picker.file_mode=FileDialog.FILE_MODE_OPEN_FILE
    picker.filters=PackedStringArray(["*.svg,*.json ; SVG or Blazon brand"])
    picker.current_dir=OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS)
    add_child(picker)
    picker.file_selected.connect(import_path)
    get_window().files_dropped.connect(drop_files)
    bar.add_child(button(browse,"Import",82,func():picker.popup_centered_ratio(.8)))
    notice.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    notice.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
    notice.clip_text=true
    bar.add_child(notice)
    notify(cfg.source)
    environment_toggle.button_pressed=cfg.studio.get("enabled",false)
    environment_toggle.toggled.connect(change_environment)
    bar.add_child(environment_toggle)
    inspector_toggle.toggle_mode=true
    inspector_toggle.add_theme_stylebox_override("pressed",box(GOLD,7,8))
    inspector_toggle.add_theme_color_override("font_pressed_color",INK)
    bar.add_child(button(inspector_toggle,"Inspector",110,layout))
    bar.add_child(button(export_button,"Export",212,start_export,true))
    export_button.tooltip_text="Render the shot at the resolution and frame rate chosen under Output"
    add_child(meter)
    meter.show_percentage=false
    meter.max_value=1.
    meter.visible=false
    meter.add_theme_stylebox_override("background",box(Color("#28313e"),3))
    meter.add_theme_stylebox_override("fill",box(GOLD,3))
    var folder=button(Button.new(),"Open folder",116,func():OS.shell_open(cfg.output))
    folder.tooltip_text=cfg.output
    bar.add_child(folder)

func change_environment(enabled):
    cfg.studio.enabled=enabled
    groups.Environment.visible=enabled
    preview.refresh_environment()
    for card in cards:
        var scene=card.get_meta("stage")
        var viewport=scene.get_viewport()
        scene.cfg.studio.enabled=enabled
        scene.refresh_environment()
        scene._process(0.)
        viewport.render_target_update_mode=SubViewport.UPDATE_ONCE
    save.text="Save settings"

func notify(message):
    notice.text=message
    notice.tooltip_text=message

func drop_files(files):
    if files.size()==1:
        import_path(files[0])
    else:
        notify("Drop one SVG or brand.json")

func remesh():
    if operation!="":
        remesh_timer.start()
        return
    var changed=false
    for field in meshed:
        changed=changed or not is_equal_approx(cfg[field],meshed[field])
    if changed:
        submit({"action":"remesh","edited":cfg})

func import_path(path):
    if operation!="":
        return
    submit({"action":"import","path":path,"edited":cfg})

func start_export():
    if operation=="export":
        submit({"action":"cancel"})
    elif operation=="":
        progress=0.
        submit({"action":"export","resolution":cfg.resolution,"edited":cfg})

func submit(request):
    if FileAccess.file_exists("res://request.json") and request.action!="cancel":
        return
    var file=FileAccess.open("res://request.tmp",FileAccess.WRITE)
    if not file:
        notify("Could not write request")
        return
    file.store_string(JSON.stringify(request))
    file.close()
    if DirAccess.rename_absolute("res://request.tmp","res://request.json")!=OK:
        notify("Could not send request")
        return
    operation=request.action
    set_shape_busy(operation=="remesh")
    browse.disabled=true
    export_button.disabled=operation!="export"
    show_export()
    notify({"import":"Preparing artwork…","look":"Preparing the %s look…" % request.get("name",""),"export":"Rendering %s at %d fps…" % [segments.resolution[picked("resolution")].text,cfg.fps],"remesh":"Rebuilding the mesh…","cancel":"Cancelling…"}[operation])

func receive():
    if operation=="" or FileAccess.file_exists("res://request.json") or not FileAccess.file_exists("res://response.json"):
        return
    if DirAccess.rename_absolute("res://response.json","res://reading.json")!=OK:
        return
    var reply=JSON.parse_string(FileAccess.get_file_as_string("res://reading.json"))
    if reply.type=="progress":
        progress=reply.fraction
        if operation=="export":
            notify("Rendering %s at %d fps   %d%%" % [segments.resolution[picked("resolution")].text,cfg.fps,int(progress*100)])
            show_export()
        return
    var was=operation
    operation=""
    set_shape_busy(false)
    browse.disabled=false
    export_button.disabled=false
    show_export()
    match reply.type:
        "remeshed":
            cfg.revision=reply.revision
            cfg.folder=reply.folder
            if preview.swap_mesh():
                for field in meshed:
                    meshed[field]=reply[field] if reply.has(field) else meshed[field]
                notify("Mesh rebuilt")
            else:
                notify("Could not load the new mesh")
                restore_mesh()
            remesh()
        "loaded": get_tree().call_deferred("reload_current_scene")
        "done": notify("Saved %s in %s" % [reply.file.get_file(),reply.file.get_base_dir()])
        "cancelled": notify("Export cancelled")
        "error":
            notify(reply.message)
            if was=="remesh":
                restore_mesh()
            if cfg.has("lookNames"):
                mark("look",cfg.lookNames.find(cfg.look))

# A dim group and a heading that says why, while the Node side builds the mesh.
func set_shape_busy(busy):
    groups["Shape"].modulate=Color(1,1,1,.5) if busy else Color.WHITE
    groups["Shape"].get_child(0).text="SHAPE   REBUILDING…" if busy else "SHAPE"

func restore_mesh():
    for field in meshed:
        cfg[field]=meshed[field]
        sliders[field].set_value_no_signal(meshed[field])

func capture():
    get_viewport().get_texture().get_image().save_png("res://editor.png")

func walkthrough():
    await get_tree().process_frame
    if not cfg.has("revision"):
        segments.quality[2].pressed.emit()
        segments.resolution[2].pressed.emit()
        assert(export_button.text=="Export  4K · %d fps" % cfg.fps)
        import_path(ProjectSettings.globalize_path("res://settings.json"))
        while operation!="":
            await get_tree().process_frame
        assert(notice.text.contains("version 2"))
        drop_files(PackedStringArray([cfg.walkthrough]))
        return
    assert(cfg.quality=="ultra" and stage_view.scaling_3d_scale==2.)
    assert(picked("resolution")==2 and cfg.resolution=="uhd")
    if cfg.look!="genesis":
        swatches.accent.color=Color("#3366ff")
        swatches.accent.color_changed.emit(swatches.accent.color)
        segments.look[cfg.lookNames.find("genesis")].pressed.emit()
        return
    assert(cfg.particles>0 and cfg.accent=="#3366ff" and segments.look[picked("look")].text=="Genesis")
    sliders.mist.value=.3
    assert(cfg.mist==.3)
    segments.resolution[1].pressed.emit()
    assert(cfg.resolution=="1080p" and export_button.text=="Export  1080p · %d fps" % cfg.fps)
    if not cfg.get("uhdTest",false):
        segments.resolution[0].pressed.emit()
    environment_toggle.button_pressed=true
    sliders.shadow.value=.42
    sliders.reflection.value=.32
    sliders.focus.value=.12
    sliders.softboxWidth.value=1.6
    sliders.lightYaw.value=12
    cards[8].pressed.emit()
    strip.ensure_control_visible(cards[8])
    set_detail(true)
    save_settings()
    while save.disabled:
        await get_tree().process_frame
    assert(save.text=="Saved")
    start_export()
    start_export()
    while operation!="":
        await get_tree().process_frame
    assert(notice.text=="Export cancelled")
    start_export()
    while operation=="export" and progress<=0.:
        await get_tree().process_frame
    assert(operation=="export")
    start_export()
    while operation!="":
        await get_tree().process_frame
    assert(notice.text=="Export cancelled")
    start_export()
    while operation!="":
        await get_tree().process_frame
    assert(notice.text.begins_with("Saved "))
    set_detail(false)
    if panel.visible:
        click_center(jump)
    await get_tree().process_frame
    await RenderingServer.frame_post_draw
    capture()
    get_tree().quit()

func set_rate(rate):
    index=mini(rate*4-1,roundi(index*float(rate)/cfg.fps))
    cfg.fps=rate
    frames=rate*4
    hero=roundi(3.2*rate)
    fraction=0.
    timeline.set_block_signals(true)
    timeline.max_value=frames-1
    timeline.value=index
    timeline.set_block_signals(false)
    save.text="Save settings"
