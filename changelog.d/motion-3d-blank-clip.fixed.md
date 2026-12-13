`blazon.motion-3d` no longer writes a blank video in about one build of three:
the Godot script minimised a window that was already minimised, which could
stop drawing. A clip whose frames are all the same picture is now refused with
`render-failed`. The reflection of the `studio` preset and the extruded sides
at steep angles are smooth, and the glow of a transparent WebM fades before
the left and right frame edges.
