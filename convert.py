import torch
from safetensors.torch import load_file

safetensor_path = r"C:\Users\harsh\OneDrive\Desktop\1_rerun\model\model.safetensors"
ckpt_path = r"C:\Users\harsh\OneDrive\Desktop\1_rerun\model_weights_config_files\model_new_model.ckpt"

state_dict = load_file(safetensor_path)
torch.save({"state_dict": state_dict}, ckpt_path)

print("Conversion complete!")
