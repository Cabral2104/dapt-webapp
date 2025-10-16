# -----------------------------------------------------------------------------
# Backend de DAPT - Servidor Flask
# -----------------------------------------------------------------------------
from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import numpy as np
import joblib
import os

app = Flask(__name__)
CORS(app) # Permite que el frontend (en otro puerto) se comunique con este backend

print("Cargando artefactos del modelo...")
try:
    # Rutas relativas a la ubicación de este script (server.py)
    # Esto asegura que funcione sin importar desde dónde ejecutes python
    base_dir = os.path.dirname(__file__)
    RUTA_MODELO = os.path.join(base_dir, 'modelos', 'modelo_dapt_final_xgboost.pkl')
    RUTA_BANCO_ITEMS = os.path.join(base_dir, 'datos', 'banco_de_items.csv')
    
    data_cargada = joblib.load(RUTA_MODELO)
    modelo = data_cargada['modelo']
    label_encoder = data_cargada['label_encoder']
    banco_items = pd.read_csv(RUTA_BANCO_ITEMS)
    print("-> ¡Modelo y banco de ítems cargados exitosamente!")
except Exception as e:
    print(f"!! ERROR CRÍTICO al cargar el modelo o los archivos: {e}")
    print("!! Asegúrate de que las carpetas 'modelos' y 'datos' estén dentro de la carpeta 'backend'.")
    modelo = None

def crear_caracteristicas_agregadas(df_respuestas, df_items):
    """Crea las características de 'score' para un nuevo estudiante."""
    if 'Tipo de Item' not in df_items.columns:
        df_items['Tipo de Item'] = 'normal'
    dimensiones = df_items['Dimension'].unique()
    for dim in dimensiones:
        items_dimension = df_items[df_items['Dimension'] == dim]
        id_items_dimension = items_dimension['ID_Item'].tolist()
        columnas_existentes = [col for col in id_items_dimension if col in df_respuestas.columns]
        if not columnas_existentes: continue
        df_temp = df_respuestas[columnas_existentes].copy()
        for item_id in columnas_existentes:
            tipo_item_series = items_dimension[items_dimension['ID_Item'] == item_id]['Tipo de Item']
            if not tipo_item_series.empty:
                tipo_item = tipo_item_series.iloc[0]
                if tipo_item == 'negativo':
                    df_temp[item_id] = 6 - df_temp[item_id]
        df_respuestas[f'score_{dim}'] = df_temp.mean(axis=1)
    return df_respuestas

@app.route('/api/start', methods=['GET'])
def start_questionnaire():
    """Devuelve la primera pregunta del cuestionario."""
    if banco_items is not None:
        # Empezamos con una pregunta de Bienestar General
        primera_pregunta = banco_items[banco_items['ID_Item'] == 'BIE01'].to_dict('records')[0]
        return jsonify(primera_pregunta)
    return jsonify({"error": "Banco de ítems no cargado"}), 500

@app.route('/api/next', methods=['POST'])
def get_next_question():
    """Recibe las respuestas, predice y devuelve la siguiente pregunta o el resultado final."""
    if modelo is None:
        return jsonify({"error": "Modelo de IA no cargado en el servidor"}), 500

    data = request.json
    respuestas_usuario = data.get('answers', {})
    
    df_prueba = pd.DataFrame([respuestas_usuario])
    df_enriquecido = crear_caracteristicas_agregadas(df_prueba, banco_items)
    
    columnas_entrenamiento = modelo.get_booster().feature_names
    
    # Asegura que el dataframe de prueba tenga todas las columnas que el modelo espera
    for col in columnas_entrenamiento:
        if col not in df_enriquecido.columns:
            df_enriquecido[col] = np.nan # Rellenar con NaN si falta alguna pregunta
    df_final = df_enriquecido[columnas_entrenamiento]

    # Realiza la predicción de probabilidades
    probabilidades = modelo.predict_proba(df_final)[0]
    perfiles = label_encoder.classes_
    perfil_predicho = perfiles[np.argmax(probabilidades)]
    confianza = float(np.max(probabilidades))
    
    preguntas_respondidas = list(respuestas_usuario.keys())
    
    # Condición de finalización
    if confianza > 0.85 or len(preguntas_respondidas) >= 35:
        return jsonify({"finished": True, "profile": perfil_predicho, "confidence": round(confianza * 100, 2)})

    # Lógica adaptativa: encontrar el perfil más incierto para guiar la siguiente pregunta
    perfil_incertidumbre = perfiles[np.argsort(probabilidades)[-2]]
    
    map_perfil_dim = {
        'ElAnsioso-Estresado': 'Ansiedad', 
        'ElAislado-Deprimido': 'Soledad', 
        'ElPerfeccionistaAnsioso': 'Procastinación Académica', 
        'ElSocialmenteSatisfechoperAbrumado': 'Estrés Académico'
    }
    dimension_sugerida = map_perfil_dim.get(perfil_incertidumbre, 'Bienestar General')
            
    banco_filtrado = banco_items[~banco_items['ID_Item'].isin(preguntas_respondidas)]
    preguntas_candidatas = banco_filtrado[banco_filtrado['Dimension'] == dimension_sugerida]
    
    if not preguntas_candidatas.empty:
        siguiente_pregunta = preguntas_candidatas.sample(1).to_dict('records')[0]
    else: # Si ya no hay preguntas de la dimensión sugerida, toma una al azar de las restantes
        siguiente_pregunta = banco_filtrado.sample(1).to_dict('records')[0]

    return jsonify({"finished": False, "next_question": siguiente_pregunta})

if __name__ == '__main__':
    # Usamos el puerto 5001 para evitar conflictos con el puerto por defecto de React (5173)
    app.run(debug=True, port=5001)