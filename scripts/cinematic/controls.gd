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
var choices := {}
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
    control.pressed.connect(action)
    return control

func style_slider(slider):
    slider.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    slider.custom_minimum_size.y=26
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

func selector(row, field, title, labels):
    row.add_child(label_for(title,16,GOLD))
    var pick:=OptionButton.new()
    pick.custom_minimum_size=Vector2(148,44)
    pick.add_theme_stylebox_override("normal",box(Color("#28313e"),7,9))
    var options=cfg[field+"s"] if field=="material" else cfg.rigs
    for option in options:
        pick.add_item(labels.get(option,option.capitalize()))
    pick.select(options.find(cfg[field]))
    pick.item_selected.connect(func(selected):
        cfg[field]=options[selected]
        select_card(null)
        save.text="Save settings")
    choices[field]=pick
    row.add_child(pick)

func reset():
    environment_toggle.button_pressed=initial.studio.get("enabled",false)
    apply_look(initial)
    select_card(null)

func apply_look(values):
    for field in choices:
        var options=cfg.materials if field=="material" else cfg.rigs
        cfg[field]=values[field]
        choices[field].select(options.find(cfg[field]))
    save.text="Save settings"
    for field in sliders:
        sliders[field].value=values[field]

func parameter(row, spec):
    var field=spec[0]
    var column := VBoxContainer.new()
    column.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    row.add_child(column)
    var heading := HBoxContainer.new()
    column.add_child(heading)
    var title=label_for(spec[1],17)
    title.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    heading.add_child(title)
    var value_label:=SpinBox.new()
    value_label.custom_minimum_size.x=96
    value_label.get_line_edit().add_theme_color_override("font_color",GOLD)
    value_label.get_line_edit().select_all_on_focus=true
    heading.add_child(value_label)
    var slider:=HSlider.new()
    style_slider(slider)
    slider.min_value=spec[2]
    slider.max_value=spec[3]
    slider.step=0.01 if spec[4]<1 else 1
    slider.value=cfg[field]
    slider.share(value_label)
    slider.set_meta("numeric",value_label)
    slider.tooltip_text=spec[1]
    slider.value_changed.connect(func(value):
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

func _ready():
    cfg=JSON.parse_string(FileAccess.get_file_as_string("res://settings.json"))
    initial=cfg.duplicate(true)
    set_rate(int(cfg.fps))
    get_window().content_scale_size=Vector2i.ZERO
    get_window().content_scale_mode=Window.CONTENT_SCALE_MODE_DISABLED
    get_window().content_scale_aspect=Window.CONTENT_SCALE_ASPECT_KEEP
    get_window().min_size=Vector2i(720,580)
    var bg:=ColorRect.new()
    add_child(bg)
    bg.color=Color("#090c12")
    bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    setup_bar()
    add_child(stack)
    preview=mount_stage(stack,Vector2i(928,522),cfg)
    screen=preview.get_parent().get_parent()
    screen.stretch=true
    if cfg.get("narrow",false):
        get_window().size=Vector2i(820,680)
    add_child(panel)
    panel.add_theme_stylebox_override("panel",box(INK,0,14))
    var scroll:=ScrollContainer.new()
    panel.add_child(scroll)
    scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
    scroll.follow_focus=true
    row.columns=1
    row.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    scroll.add_child(row)
    row.add_theme_constant_override("v_separation",3)
    row.add_theme_constant_override("h_separation",16)

    title_label=label_for(cfg.title,25)
    row.add_child(title_label)
    for field in ["material","lighting"]:
        var line:=HBoxContainer.new()
        line.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        row.add_child(line)
        selector(line,field,"Finish" if field=="material" else "Lighting",{"brand":"SVG colors","gold":"Liquid gold","split":"Split light"})
        choices[field].size_flags_horizontal=Control.SIZE_EXPAND_FILL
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
    status.custom_minimum_size.x=168
    status.add_theme_font_size_override("font_size",17)
    transport.add_child(status)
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
    for spec in [["angle","Turn (°)",-80,80,1],["dolly","Dolly",0,2,.05],["keyEnergy","Key light",0,8,.05],["rimEnergy","Rim light",0,8,.05],["polish","Polish",0,1,.01],["intensity","Intensity",0,2,.05]]:
        parameter(row,spec)
    actions.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    actions.size_flags_vertical=Control.SIZE_SHRINK_END | Control.SIZE_EXPAND
    row.add_child(actions)
    actions.add_child(button(Button.new(),"Reset",88,reset))
    save.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    actions.add_child(button(save,"Save settings",146,save_settings,true))
    get_viewport().size_changed.connect(layout)
    layout()
    if cfg.get("walkthrough","")!="":
        call_deferred("walkthrough")
    elif cfg.smoke:
        call_deferred("exercise")

func exercise():
    await get_tree().process_frame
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
        assert(cfg[field]==cfg.looks[2].values[field] if field in choices else is_equal_approx(cfg[field],cfg.looks[2].values[field]))
    save_settings()
    while save.disabled:
        await get_tree().process_frame
    assert(save.text=="Saved")
    var saved=JSON.parse_string(FileAccess.get_file_as_string(cfg.output.path_join("resolved.json")))
    assert(saved.material=="gold" and saved.angle==cfg.angle)
    assert(cfg.material=="gold" and index==hero)
    sliders.angle.value=12
    sliders.dolly.value=1
    choices.material.item_selected.emit(1)
    choices.lighting.item_selected.emit(2)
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
    status.text="%03d / %d    %.2f s" % [index+1,frames,index/float(cfg.fps)]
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

var row:=GridContainer.new()
var gallery:=HBoxContainer.new()
var actions:=HBoxContainer.new()
var title_label:Label
var stack:=VBoxContainer.new()
var screen:SubViewportContainer
var panel:=PanelContainer.new()
var strip:=ScrollContainer.new()
var bar:=HBoxContainer.new()
var notice:=Label.new()
var resolution:=OptionButton.new()
var rate:=OptionButton.new()
var export_button:=Button.new()
var browse:=Button.new()
var environment_toggle:=CheckButton.new()
var operation:=""
var progress:=0.

func layout():
    var size=get_viewport().get_visible_rect().size
    var narrow=size.x<1040
    var width=size.x-24 if narrow else size.x-352
    row.columns=3 if narrow else 1
    title_label.visible=not narrow
    row.move_child(actions,3 if narrow else row.get_child_count()-1)
    for choice in choices.values():
        choice.custom_minimum_size.x=108 if narrow else 148
    save.custom_minimum_size.x=112 if narrow else 146
    var tile_width=clampi(floori((width-40.)/6.),104,192)
    var tile_height=roundi((tile_width-4)*9./16.)+34
    for card in cards:
        card.custom_minimum_size=Vector2(tile_width,tile_height)
        var face=card.get_child(0)
        face.scale=Vector2.ONE*((tile_width-4.)/144.)
        face.position.x=2.
        face.get_child(1).add_theme_font_size_override("font_size",clampi(roundi(15./face.scale.x),13,18))
    strip.custom_minimum_size.y=tile_height+6
    var reserve=224 if narrow else 0
    var height=maxi(72,mini(int(width*9/16),int(size.y-138-tile_height-reserve)))
    screen.custom_minimum_size=Vector2(int(height*16/9),height)
    screen.size_flags_horizontal=Control.SIZE_SHRINK_CENTER
    stack.position=Vector2(12,66)
    stack.size=Vector2(width,height+tile_height+58)
    panel.position=Vector2(12,height+tile_height+130) if narrow else Vector2(size.x-320,64)
    panel.size=Vector2(width,size.y-panel.position.y-4) if narrow else Vector2(320,size.y-64)
    bar.position=Vector2(12,9)
    bar.size.x=size.x-24
    bar.get_child(0).visible=not narrow
    environment_toggle.text="Floor" if narrow else "Studio light"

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
    resolution.add_item("720p")
    resolution.add_item("4K UHD")
    resolution.select(1 if cfg.get("resolution","720p")=="uhd" else 0)
    resolution.item_selected.connect(func(i):
        cfg.resolution="uhd" if i else "720p"
        save.text="Save settings")

    rate.add_item("60 fps",60)
    rate.add_item("30 fps",30)
    rate.select(0 if cfg.fps==60 else 1)
    rate.item_selected.connect(func(i):set_rate(rate.get_item_id(i)))
    bar.add_child(rate)
    bar.add_child(resolution)
    bar.add_child(button(export_button,"Export",110,start_export,true))
    bar.add_child(button(Button.new(),"Folder",76,func():OS.shell_open(cfg.output)))

func change_environment(enabled):
    cfg.studio.enabled=enabled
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

func import_path(path):
    if operation!="":
        return
    cfg.resolution="uhd" if resolution.selected else "720p"
    submit({"action":"import","path":path,"edited":cfg})

func start_export():
    if operation=="export":
        submit({"action":"cancel"})
    elif operation=="":
        progress=0.
        submit({"action":"export","resolution":"uhd" if resolution.selected else "720p","edited":cfg})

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
    browse.disabled=true
    rate.disabled=true
    resolution.disabled=true
    export_button.disabled=operation!="export"
    export_button.text="Cancel" if operation=="export" else "Export"
    notify({"import":"Preparing artwork…","export":"Rendering…","cancel":"Cancelling…"}[operation])

func receive():
    if operation=="" or FileAccess.file_exists("res://request.json") or not FileAccess.file_exists("res://response.json"):
        return
    if DirAccess.rename_absolute("res://response.json","res://reading.json")!=OK:
        return
    var reply=JSON.parse_string(FileAccess.get_file_as_string("res://reading.json"))
    if reply.type=="progress":
        progress=reply.fraction
        if operation=="export":
            notify("Rendering   %d%%" % int(progress*100))
        return
    operation=""
    browse.disabled=false
    rate.disabled=false
    resolution.disabled=false
    export_button.disabled=false
    export_button.text="Export"
    match reply.type:
        "loaded": get_tree().call_deferred("reload_current_scene")
        "done": notify("Saved "+reply.file.get_file())
        "cancelled": notify("Export cancelled")
        "error": notify(reply.message)

func capture():
    get_viewport().get_texture().get_image().save_png("res://editor.png")

func walkthrough():
    await get_tree().process_frame
    if not cfg.has("revision"):
        resolution.select(1)
        import_path(ProjectSettings.globalize_path("res://settings.json"))
        while operation!="":
            await get_tree().process_frame
        assert(notice.text.contains("version 2"))
        drop_files(PackedStringArray([cfg.walkthrough]))
        return
    assert(resolution.selected==1 and cfg.resolution=="uhd")
    if not cfg.get("uhdTest",false):
        resolution.select(0)
        resolution.item_selected.emit(0)
    environment_toggle.button_pressed=true
    cards[2].pressed.emit()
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
    await get_tree().process_frame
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
