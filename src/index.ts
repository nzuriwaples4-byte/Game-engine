/**
 * Kiln: a small, batteries-included 2D game engine for the web.
 * Everything is exported from this one entry point.
 */

// Core
export { Engine, type EngineOptions } from './core/Engine';
export { GameLoop, type GameLoopOptions } from './core/GameLoop';
export { EventEmitter, type Listener } from './core/EventEmitter';

// Math
export { Vec2 } from './math/Vec2';
export { Rect } from './math/Rect';
export { Random, random } from './math/Random';
export * from './math/MathUtils';

// ECS
export { World, Query, type Entity, type ComponentType, type ComponentInstances, type System, type WorldEvents } from './ecs/World';
export { Transform } from './ecs/Transform';

// Scenes
export { Scene } from './scene/Scene';
export { SceneManager, type TransitionOptions } from './scene/SceneManager';

// Rendering
export { Renderer, type RendererOptions, type DrawOptions, type TextOptions } from './render/Renderer';
export { Camera, type FollowOptions } from './render/Camera';
export { Texture, createCanvas, type Frame, type TextureSource, type GridOptions } from './render/Texture';
export { Sprite, Shape, type SpriteOptions, type ShapeOptions } from './render/components';
export { RenderSystem, type RenderSystemOptions } from './render/RenderSystem';
export { parseHex, toHex, lerpColor, withAlpha, type RGB } from './render/Color';

// Physics
export { PhysicsSystem, type PhysicsOptions, type PhysicsEvents, type CollisionEvent, type TriggerEvent } from './physics/PhysicsSystem';
export { Body, Collider, type BodyOptions, type BodyType, type ColliderOptions, type Contacts } from './physics/components';
export * from './physics/Collision';
export { SpatialHash } from './physics/SpatialHash';

// Tilemaps
export { Tilemap, type TilemapOptions, type TileHit, type TileRaycastHit } from './tilemap/Tilemap';

// Animation
export { Ease, type EasingFn } from './anim/Easing';
export { Tween, TweenManager, type TweenOptions } from './anim/Tween';
export { Timers, type TimerHandle } from './anim/Timers';
export { Animator, AnimationSystem, type AnimationClip } from './anim/Animator';

// Particles
export { ParticleSystem, type EmitOptions, type Range } from './particles/Particles';

// Input
export { Input, type InputOptions, type PointerState } from './input/Input';

// Audio
export { AudioManager, type PlayOptions, type SoundHandle, type Tune, type TuneTrack } from './audio/AudioManager';
export { Sfx, synthesize, noteToFrequency, type SynthOptions, type Waveform } from './audio/Synth';

// Assets
export { Assets } from './assets/Assets';

// Debug
export { DebugOverlay } from './debug/DebugOverlay';
