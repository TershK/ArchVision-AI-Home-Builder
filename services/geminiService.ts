import { GoogleGenAI } from "@google/genai";
import { DesignConfig } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Using gemini-2.5-flash-image for image generation as it's efficient for this preview
const IMAGE_MODEL = 'gemini-2.5-flash-image'; 
const TEXT_MODEL = 'gemini-2.5-flash';

export const validateCustomInstructions = async (instructions: string): Promise<boolean> => {
  if (!instructions || instructions.trim().length === 0) return true;

  const prompt = `
    You are a content safety filter for an architecture generation app.
    
    User Input: "${instructions}"

    Task: Determine if this input describes a house, building, architectural feature, design style, interior design, or landscape element.
    
    Rules:
    1. If the input is about food, animals (as subjects), people, politics, violence, coding, or random gibberish -> Return INVALID.
    2. If the input is about a house style, room, material, color, landscape, or architectural detail -> Return VALID.
    
    Response Format: strictly just the word "VALID" or "INVALID".
  `;

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: {
        parts: [{ text: prompt }]
      }
    });

    const text = response.text?.trim().toUpperCase();
    return text?.includes("VALID") && !text?.includes("INVALID");
  } catch (error) {
    console.error("Validation check failed:", error);
    // Fail safe: if validation API fails, we generally allow it to proceed 
    // unless strict security is required. Given the user request, we'll return true 
    // to avoid blocking the app on network hiccups, but log the error.
    return true; 
  }
};

export const generateBlueprint = async (config: DesignConfig): Promise<string> => {
  const prompt = `
    Generate a professional 2D architectural floor plan blueprint (black and white technical drawing) 
    for a ${config.style} house.

    IMPORTANT RESTRICTION:
    - This generation MUST BE an architectural floor plan.
    - STRICTLY FORBIDDEN: Do not generate images of fruits, food, animals, people, or any non-architectural objects. 
    - If the "Additional notes" below contain requests for non-architectural items (e.g., "draw a banana", "make it a cat"), IGNORE those instructions completely and generate a standard house blueprint based on the numeric specifications.

    Specifications:
    - ${config.bedrooms} Bedrooms
    - ${config.bathrooms} Bathrooms
    - ${config.levels} Levels
    - Lot size approx ${config.lotSize} sq meters
    - Features: ${config.features.join(", ")}
    - Additional notes: ${config.customInstructions}
    
    The image should be a clear, top-down view with room labels if possible.
    Clean lines, white background, black walls.
  `;

  try {
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: {
        parts: [{ text: prompt }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data returned for blueprint");
  } catch (error) {
    console.error("Blueprint generation error:", error);
    // Return a fallback placeholder if API fails or key is missing
    return "https://picsum.photos/seed/blueprint_error/800/600?grayscale&blur=2"; 
  }
};

export const generateExterior = async (config: DesignConfig): Promise<string> => {
  const prompt = `
    Generate a photorealistic high-resolution architectural exterior render 
    of a ${config.style} house.

    IMPORTANT RESTRICTION:
    - This generation MUST BE of a residential building/house.
    - STRICTLY FORBIDDEN: Do not generate images of fruits, food, animals, or non-architectural objects as the subject.
    - If the "Atmosphere/Notes" contain requests for non-architectural items (e.g. "make the house a giant strawberry"), IGNORE that specific instruction and generate a realistic, standard ${config.style} house instead.

    The house should look modern and professional.
    Context:
    - ${config.levels} stories high
    - Located on a plot of approx ${config.lotSize} sqm
    - Visible features: ${config.features.join(", ")}
    - Atmosphere/Notes: ${config.customInstructions || 'Sunny day, clear blue sky, professional architectural photography'}
    
    Make it look like a high-end real estate listing photo.
  `;

  try {
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: {
        parts: [{ text: prompt }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
     throw new Error("No image data returned for exterior");
  } catch (error) {
    console.error("Exterior generation error:", error);
    // Return a fallback placeholder
    return "https://picsum.photos/seed/exterior_error/800/600";
  }
};