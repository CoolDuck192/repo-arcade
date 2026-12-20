"""Web entry point for google/GNM Head and GNM Prediction (Apache-2.0)."""
from functools import lru_cache
from io import BytesIO
from threading import Lock

import numpy as np
from fastapi import FastAPI, File, HTTPException, Query, Response, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError
from gnm.shape import gnm_numpy, semantic_sampler

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/static", StaticFiles(directory="static"))
lock = Lock()
spec = dict(version=gnm_numpy.GNMMajorVersion.V4, variant=gnm_numpy.GNMVariant.HEAD)
Image.MAX_IMAGE_PIXELS = 12_000_000


@lru_cache(maxsize=1)
def model():
    return gnm_numpy.GNM.from_remote(**spec)


@lru_cache(maxsize=1)
def expressions():
    return semantic_sampler.ExpressionSampler()


@lru_cache(maxsize=1)
def predictors():
    from gnm.prediction.models import catalog
    from gnm.prediction.predictors import gmr, landmarks
    from gnm.prediction.predictors.detectors import iterative_detector
    net = landmarks.LandmarkModel.from_remote(
        **spec, preset=catalog.LandmarkModelPreset.EDGE_XXS)
    detector = iterative_detector.IterativeDetector(model=net)
    regressor = gmr.GMRModel.from_remote(
        **spec, preset=catalog.GMRModelPreset.VIT_LARGE,
        signature="inference_with_camera_to_image")
    return detector, regressor


def mesh(vertices):
    xyz = np.asarray(vertices, dtype="<f4").reshape(-1, 3)
    faces = np.asarray(model().triangles, dtype="<u4").reshape(-1, 3)
    if not np.isfinite(xyz).all() or faces.max() >= len(xyz):
        raise HTTPException(500, "The model returned an invalid mesh.")
    header = np.array([len(xyz), len(faces)], dtype="<u4")
    return Response(header.tobytes() + xyz.tobytes() + faces.tobytes(),
                    media_type="application/octet-stream",
                    headers={"Cache-Control": "private, no-store"})


@app.get("/")
def home():
    return FileResponse("index.html")


@app.get("/healthz")
def health():
    return {"status": "ready", "model": "GNM Head v4"}


@app.get("/mesh")
def generate(expression: str = "NEUTRAL", intensity: float = Query(1, ge=0, le=1),
             seed: int = Query(42, ge=0, le=65535)):
    with lock:
        if expression == "NEUTRAL":
            return mesh(model()())
        if expression not in semantic_sampler.Expression.__members__:
            raise HTTPException(422, "Unknown expression")
        vector = expressions().sample_expression(
            semantic_sampler.Expression[expression], rng=np.random.default_rng(seed))[0]
        return mesh(model()(expression=vector * intensity))


@app.get("/expressions")
def labels():
    return ["NEUTRAL", *semantic_sampler.Expression.__members__]


@app.post("/predict")
def predict(photo: UploadFile = File()):
    from gnm.prediction.predictors.core import camera
    with lock:
        raw = photo.file.read(6_000_001)
        if len(raw) > 6_000_000:
            raise HTTPException(413, "Choose a JPEG or PNG smaller than 6 MB.")
        try:
            with Image.open(BytesIO(raw), formats=["JPEG", "PNG"]) as src:
                if src.width * src.height > Image.MAX_IMAGE_PIXELS:
                    raise HTTPException(413, "Choose a photo under 12 megapixels.")
                image = ImageOps.exif_transpose(src).convert("RGB")
                image.thumbnail((1600, 1600))
                rgb = np.asarray(image)
        except (Image.DecompressionBombError, UnidentifiedImageError, OSError, ValueError) as exc:
            raise HTTPException(422, "Choose a readable JPEG or PNG.") from exc
        detector, regressor = predictors()
        boxes = detector.predict_from_image(rgb)
        if len(boxes) != 1:
            raise HTTPException(422, "Use an image with exactly one clearly visible face.")
        roi = regressor.roi_from_box(boxes[0])
        lens = camera.PinholeIntrinsics.from_image_sizes([image.size])
        result = regressor.predict_from_rois([rgb], [roi], camera_to_image=lens.crop([roi]))
        return mesh(model()(identity=result.identity[0], expression=result.expression[0],
                            rotations=result.rotations[0]))
