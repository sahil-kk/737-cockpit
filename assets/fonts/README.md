# Panel lettering font

`Jost-Medium.ttf` and `Jost-SemiBold.ttf` are static instances (wght 500 / 600)
of Jost by the Jost Project Authors, cut from the variable font in google/fonts
(`ofl/jost/Jost[wght].ttf`) with `fontTools.varLib.instancer`. Licence: SIL Open
Font License 1.1, see `OFL-Jost.txt`.

Jost is an open, geometric Futura-style face standing in for Boeing's panel
lettering. The Blender builds (`build_reference_overhead.py`,
`build_front_panel.py`) convert it to mesh; the runtime canvases use the same
family through next/font.
