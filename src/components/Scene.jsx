import { useEffect, useRef } from 'react';
import { SCENES } from '../pixel/scenes';
import { useAppearance } from '../context/AppearanceContext';

const FRAME_MS = 150;

export function SceneThumb({ scene, width = 160, height = 90 }) {
    const ref = useRef(null);
    useEffect(() => {
        SCENES[scene].draw(ref.current.getContext('2d'), width, height);
    }, [scene, width, height]);
    return <canvas ref={ref} width={width} height={height} className="scene-thumb" />;
}

export default function Scene() {
    const { design, screen, settings } = useAppearance();
    const backRef = useRef(null);
    const frontRef = useRef(null);
    const w = Math.ceil(screen.w / screen.px);
    const h = Math.ceil(screen.h / screen.px);

    useEffect(() => {
        const scene = SCENES[design.scene];
        const back = backRef.current.getContext('2d');
        const front = frontRef.current.getContext('2d');
        back.clearRect(0, 0, w, h);
        scene.draw(back, w, h);
        front.clearRect(0, 0, w, h);
        if (!settings.animated) return undefined;

        let frame = 0;
        const timer = setInterval(() => {
            if (document.hidden) return;
            front.clearRect(0, 0, w, h);
            scene.animate(front, w, h, frame++);
        }, FRAME_MS);
        return () => clearInterval(timer);
    }, [design, w, h, settings.animated]);

    const style = { width: w * screen.px, height: h * screen.px };
    return (
        <div className="scene" aria-hidden="true">
            <canvas ref={backRef} width={w} height={h} style={style} />
            <canvas ref={frontRef} width={w} height={h} style={style} />
        </div>
    );
}
