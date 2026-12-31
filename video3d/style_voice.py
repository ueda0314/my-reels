"""Style-Bert-VITS2 JVNV Japanese narration for the reel renderer."""
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def load_model():
    from huggingface_hub import hf_hub_download
    from style_bert_vits2.constants import Languages
    from style_bert_vits2.nlp import bert_models
    from style_bert_vits2.tts_model import TTSModel

    bert = "ku-nlp/deberta-v2-large-japanese-char-wwm"
    bert_models.load_model(Languages.JP, bert)
    bert_models.load_tokenizer(Languages.JP, bert)
    repo = "litagin/style_bert_vits2_jvnv"
    files = ["jvnv-M2-jp_e159_s17000.safetensors", "config.json", "style_vectors.npy"]
    paths = [Path(hf_hub_download(repo, f"jvnv-M2-jp/{name}")) for name in files]
    return TTSModel(model_path=paths[0], config_path=paths[1], style_vec_path=paths[2], device="cpu")


def synthesize(text, output, speed=1.12, style="Happy", weight=1.35):
    from scipy.io.wavfile import write
    model = load_model()
    rate, audio = model.infer(text=text, length=1 / speed, style=style,
                              style_weight=weight, line_split=False)
    write(output, rate, audio)


if __name__ == "__main__":
    load_model()
