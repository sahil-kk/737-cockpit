"use client";

import { Component, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ISSUES_URL } from "@/components/site/Disclaimer";

let webglSupport: boolean | undefined;

/** True when the browser can create a WebGL2 context (three.js needs it). */
export function detectWebGL2(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    webglSupport = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

const noSubscribe = () => () => {};

function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-slate-950 px-6 text-center text-slate-100">
      <h1 className="text-2xl font-semibold tracking-wide">{title}</h1>
      <div className="max-w-xl space-y-3 text-slate-300">{children}</div>
      <div className="flex gap-3">
        <button type="button" onClick={() => window.location.reload()}
          className="rounded-md bg-blue-600 px-6 py-2 font-mono tracking-widest hover:bg-blue-500">
          RELOAD
        </button>
        <Link href="/" className="rounded-md border border-slate-600 px-6 py-2 font-mono tracking-widest hover:border-slate-400">
          HOME
        </Link>
      </div>
    </main>
  );
}

function NoWebGL() {
  return (
    <Problem title="3D graphics are not available">
      <p>
        This simulator needs WebGL 2, and your browser could not start it. Try the latest Chrome, Edge,
        Firefox or Safari on a desktop or laptop.
      </p>
      <p className="text-sm text-slate-400">
        If you already use one: turn on &quot;Use graphics acceleration when available&quot; in the browser settings,
        update your graphics driver, then restart the browser. Chrome shows the details at chrome://gpu.
      </p>
    </Problem>
  );
}

/** Catches anything the 3D scene throws (failed model download, lost or
 * refused WebGL context) and shows a readable message instead of a dark page. */
class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Problem title="The cockpit could not load">
        <p>
          Something went wrong while loading the 3D cockpit. This is usually a dropped connection
          during the download, or the graphics driver stopping WebGL. Reloading normally fixes it.
        </p>
        <p className="font-mono text-xs text-slate-500">{this.state.error.message}</p>
        <p className="text-sm text-slate-400">
          If it keeps happening, please{" "}
          <a href={ISSUES_URL} className="text-blue-400 underline">report it</a> with your browser and
          graphics card.
        </p>
      </Problem>
    );
  }
}

export function WebGLGate({ children }: { children: ReactNode }) {
  // Server render assumes support; the client checks before the scene mounts.
  const supported = useSyncExternalStore(noSubscribe, detectWebGL2, () => true);
  if (!supported) return <NoWebGL />;
  return <SceneErrorBoundary>{children}</SceneErrorBoundary>;
}
