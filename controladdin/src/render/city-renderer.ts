import {
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshStandardMaterial,
    OrthographicCamera,
    PCFShadowMap,
    Plane,
    PlaneGeometry,
    Raycaster,
    Scene,
    Vector2,
    Vector3,
    WebGLRenderer,
    type BatchedMesh,
} from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import cityModelsGlb from '../assets/generated/city-models.glb';
import type { CityState } from '../domain/city/city-state';
import type { Plot } from '../domain/layout/city-layout';
import type { Tile } from '../domain/layout/grid';
import type { Vehicle } from '../domain/traffic/vehicle';
import { parseGlb } from './glb';
import { createModelBatch } from './model-batch';
import { ModelLibrary } from './model-library';
import { GROUND_COLOR, SKY_COLOR, buildingTint } from './palette';
import { buildingPlacements, outskirtTiles, roadPlacements, sceneryPlacements } from './placements';
import { detectRenderQuality } from './render-quality';
import { VehicleLayer } from './vehicle-layer';

const VIEW_SIZE = 28;
const CAMERA_DISTANCE = 60;
const GROUND_LEVEL = -0.005;
const OUTSKIRT_WIDTH = 3;

export class CityRenderer {
    readonly #container: HTMLElement;
    readonly #renderer: WebGLRenderer;
    readonly #scene = new Scene();
    readonly #camera = new OrthographicCamera(-1, 1, 1, -1, -500, 500);
    readonly #controls: MapControls;
    readonly #sun = new DirectionalLight(0xffffff, 2.6);
    readonly #raycaster = new Raycaster();
    readonly #ground = new Plane(new Vector3(0, 1, 0), 0);
    readonly #resizeObserver: ResizeObserver;
    readonly #models = new ModelLibrary(parseGlb(cityModelsGlb));
    readonly #material = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
    readonly #vehicles: VehicleLayer;
    readonly #color = new Color();
    #cityGroup: Group | undefined;
    #cityResources: { dispose(): void }[] = [];
    #buildings: BatchedMesh | undefined;
    #buildingPlots = new Map<number, Plot>();
    #city: CityState | undefined;

    constructor(container: HTMLElement, maxVehicles: number) {
        const quality = detectRenderQuality();
        this.#container = container;
        this.#renderer = new WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
        this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
        this.#renderer.shadowMap.enabled = quality.shadows;
        this.#renderer.shadowMap.type = PCFShadowMap;
        this.#renderer.domElement.classList.add('cc-canvas');
        container.append(this.#renderer.domElement);

        this.#scene.background = new Color(SKY_COLOR);
        this.#scene.add(new HemisphereLight('#f4f8ff', '#8d9a7a', 1.6));
        this.#sun.castShadow = quality.shadows;
        this.#sun.shadow.mapSize.set(2048, 2048);
        this.#sun.shadow.bias = -0.0005;
        this.#sun.shadow.normalBias = 0.02;
        this.#scene.add(this.#sun, this.#sun.target);

        this.#camera.position.set(CAMERA_DISTANCE, CAMERA_DISTANCE, CAMERA_DISTANCE);
        this.#camera.lookAt(0, 0, 0);
        this.#controls = new MapControls(this.#camera, this.#renderer.domElement);
        this.#controls.enableDamping = true;
        this.#controls.dampingFactor = 0.08;
        this.#controls.minZoom = 0.25;
        this.#controls.maxZoom = 8;
        this.#controls.minPolarAngle = 0.35;
        this.#controls.maxPolarAngle = 1.15;

        this.#vehicles = new VehicleLayer(this.#models, this.#material, maxVehicles);
        this.#scene.add(this.#vehicles.mesh);

        this.#resizeObserver = new ResizeObserver(() => {
            this.#resize();
        });
        this.#resizeObserver.observe(container);
        this.#resize();
    }

    get canvas(): HTMLCanvasElement {
        return this.#renderer.domElement;
    }

    setCity(city: CityState): void {
        this.#city = city;
        if (this.#cityGroup !== undefined) {
            this.#scene.remove(this.#cityGroup);
        }
        this.#disposeCityResources();
        const extent = (city.layout.rings + 1) * 3 + 4 + OUTSKIRT_WIDTH;
        const center = city.layout.center;

        const group = new Group();
        group.add(this.#createGround(center, extent), this.#createScenery(city), this.#createBuildings(city.plots));
        this.#scene.add(group);
        this.#cityGroup = group;

        this.#fitShadow(center, extent);
        this.#controls.target.set(center.x, 0, center.y);
        this.#camera.position.set(center.x + CAMERA_DISTANCE, CAMERA_DISTANCE, center.y + CAMERA_DISTANCE);
        this.#camera.zoom = Math.min(1.6, VIEW_SIZE / Math.max(extent, 8));
        this.#camera.updateProjectionMatrix();
        this.#controls.update();
    }

    render(vehicles: Iterable<Vehicle>, timeSeconds: number): void {
        this.#vehicles.update(vehicles, timeSeconds);
        this.#controls.update();
        this.#renderer.render(this.#scene, this.#camera);
    }

    pickPlot(clientX: number, clientY: number): Plot | undefined {
        const bounds = this.#renderer.domElement.getBoundingClientRect();
        const pointer = new Vector2(
            ((clientX - bounds.left) / bounds.width) * 2 - 1,
            -((clientY - bounds.top) / bounds.height) * 2 + 1,
        );
        this.#raycaster.setFromCamera(pointer, this.#camera);
        if (this.#buildings !== undefined) {
            const hit = this.#raycaster.intersectObject(this.#buildings, false)[0];
            if (hit?.batchId !== undefined) {
                return this.#buildingPlots.get(hit.batchId);
            }
        }
        const point = this.#raycaster.ray.intersectPlane(this.#ground, new Vector3());
        return point === null ? undefined : this.#city?.plotAt({ x: Math.round(point.x), y: Math.round(point.z) });
    }

    dispose(): void {
        this.#resizeObserver.disconnect();
        this.#controls.dispose();
        this.#disposeCityResources();
        this.#vehicles.dispose();
        this.#material.dispose();
        this.#renderer.dispose();
        this.#renderer.domElement.remove();
    }

    #createGround(center: Tile, extent: number): Mesh {
        const size = extent * 2 + 20;
        const ground = new Mesh(
            this.#track(new PlaneGeometry(size, size).rotateX(-Math.PI / 2)),
            this.#track(new MeshStandardMaterial({ color: GROUND_COLOR, roughness: 1 })),
        );
        ground.position.set(center.x, GROUND_LEVEL, center.y);
        ground.receiveShadow = true;
        return ground;
    }

    #createScenery(city: CityState): BatchedMesh {
        const roads = city.layout.roads;
        const placements = [
            ...roadPlacements(roads),
            ...sceneryPlacements(city.layout.parks, outskirtTiles(roads, OUTSKIRT_WIDTH)),
        ];
        const { mesh } = createModelBatch(this.#models, placements, this.#material);
        mesh.perObjectFrustumCulled = false;
        mesh.sortObjects = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return this.#track(mesh);
    }

    #createBuildings(plots: readonly Plot[]): BatchedMesh {
        const { mesh, instanceIds } = createModelBatch(this.#models, buildingPlacements(plots), this.#material);
        this.#buildingPlots = new Map();
        plots.forEach((plot, index) => {
            const instanceId = instanceIds[index];
            if (instanceId !== undefined) {
                this.#buildingPlots.set(instanceId, plot);
                mesh.setColorAt(instanceId, this.#color.set(buildingTint(plot.entity)));
            }
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.#buildings = mesh;
        return this.#track(mesh);
    }

    #track<T extends { dispose(): void }>(resource: T): T {
        this.#cityResources.push(resource);
        return resource;
    }

    #disposeCityResources(): void {
        for (const resource of this.#cityResources) {
            resource.dispose();
        }
        this.#cityResources = [];
        this.#buildings = undefined;
    }

    #fitShadow(center: Tile, extent: number): void {
        const shadowCamera = this.#sun.shadow.camera;
        shadowCamera.left = -extent;
        shadowCamera.right = extent;
        shadowCamera.top = extent;
        shadowCamera.bottom = -extent;
        shadowCamera.near = 1;
        shadowCamera.far = extent * 6;
        shadowCamera.updateProjectionMatrix();
        this.#sun.position.set(center.x - extent, extent * 2, center.y + extent * 0.6);
        this.#sun.target.position.set(center.x, 0, center.y);
    }

    #resize(): void {
        const width = Math.max(this.#container.clientWidth, 1);
        const height = Math.max(this.#container.clientHeight, 1);
        const aspect = width / height;
        this.#renderer.setSize(width, height);
        this.#camera.left = (-VIEW_SIZE * aspect) / 2;
        this.#camera.right = (VIEW_SIZE * aspect) / 2;
        this.#camera.top = VIEW_SIZE / 2;
        this.#camera.bottom = -VIEW_SIZE / 2;
        this.#camera.updateProjectionMatrix();
    }
}
