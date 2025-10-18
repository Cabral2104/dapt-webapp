document.addEventListener('DOMContentLoaded', () => {
    const appContainer = document.getElementById('app');
    const API_URL = 'http://127.0.0.1:5001';

    let state = {
        gameState: 'start', // 'start', 'loading', 'questioning', 'result'
        currentQuestion: null,
        answers: {},
        result: null,
        questionNumber: 1,
    };

    const profileDescriptions = {
        'ElResiliente': "Muestras una notable capacidad para manejar el estrés y mantener una perspectiva positiva. Tienes una base sólida de bienestar emocional.",
        'ElAislado-Deprimido': "Parece que podrías estar sintiéndote desconectado/a y con un estado de ánimo bajo. Es importante recordar que no estás solo/a y que buscar apoyo es un signo de fortaleza.",
        'ElAnsioso-Estresado': "Es posible que te sientas abrumado/a por la ansiedad y el estrés académico. Identificar las fuentes de esta presión es el primer paso para encontrar un mejor equilibrio.",
        'ElPerfeccionistaAnsioso': "Tu perfil sugiere una alta autoexigencia que podría estar generando ansiedad. Es valioso reconocer tus logros y ser más compasivo/a contigo mismo/a.",
        'ElSocialmenteSatisfechoperAbrumado': "Aunque cuentas con un buen círculo de apoyo, la carga académica parece ser un desafío importante en este momento. Apoyarte en tus redes puede ser clave."
    };

    const render = () => {
        appContainer.innerHTML = '';
        appContainer.classList.remove('fade-in');
        
        void appContainer.offsetWidth; 
        appContainer.classList.add('fade-in');

        switch (state.gameState) {
            case 'start':
                appContainer.innerHTML = `
                    <div class="bg-white rounded-3xl shadow-lg p-8 sm:p-12 text-center max-w-xl">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 text-indigo-600 mx-auto mb-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>
                        <h1 class="text-3xl font-extrabold text-slate-900">Bienvenido a DAPT</h1>
                        <p class="mt-4 text-lg text-slate-600">Una herramienta de apoyo para entender mejor tu bienestar emocional. Responde con honestidad para obtener una retroalimentación personalizada.</p>
                        <p class="mt-2 text-sm text-slate-500">Tus respuestas son confidenciales y seguras.</p>
                        <button id="start-btn" class="mt-8 w-full sm:w-auto inline-block bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-8 rounded-xl shadow-md transition-transform duration-200 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-indigo-300">
                            Comenzar Cuestionario
                        </button>
                    </div>`;
                document.getElementById('start-btn').addEventListener('click', handleStart);
                break;
            case 'loading':
                appContainer.innerHTML = `
                    <div class="text-center">
                        <div class="animate-spin rounded-full h-12 w-12 border-b-4 border-indigo-600 mx-auto"></div>
                        <p class="mt-4 text-lg text-slate-600">Analizando tus respuestas...</p>
                    </div>`;
                break;
            case 'questioning':
                const questionText = state.currentQuestion['Item (Pregunta para los estudiantes o usuarios)'];
                appContainer.innerHTML = `
                    <div class="w-full max-w-2xl">
                        <div class="text-center mb-4 slide-up">
                            <p class="font-semibold text-indigo-600">${state.currentQuestion.Dimension}</p>
                            <p class="text-sm text-slate-500">Pregunta ${state.questionNumber}</p>
                        </div>
                        <div class="bg-white rounded-3xl shadow-lg p-8 sm:p-12 slide-up" style="animation-delay: '0.1s'">
                            <h2 class="text-2xl text-center font-bold text-slate-900 mb-8">${questionText}</h2>
                            <div id="options-container" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                <button data-value="1" class="option-btn text-center w-full p-4 border-2 border-slate-200 rounded-xl font-semibold hover:border-indigo-500 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-200">Nunca</button>
                                <button data-value="2" class="option-btn text-center w-full p-4 border-2 border-slate-200 rounded-xl font-semibold hover:border-indigo-500 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-200">Casi nunca</button>
                                <button data-value="3" class="option-btn text-center w-full p-4 border-2 border-slate-200 rounded-xl font-semibold hover:border-indigo-500 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-200">A veces</button>
                                <button data-value="4" class="option-btn text-center w-full p-4 border-2 border-slate-200 rounded-xl font-semibold hover:border-indigo-500 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-200">Casi siempre</button>
                                <button data-value="5" class="option-btn text-center w-full p-4 border-2 border-slate-200 rounded-xl font-semibold hover:border-indigo-500 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-200">Siempre</button>
                            </div>
                        </div>
                    </div>`;
                document.querySelectorAll('.option-btn').forEach(btn => {
                    btn.addEventListener('click', () => handleAnswer(parseInt(btn.dataset.value)));
                });
                break;
            case 'result':
                // --- INICIO DE CAMBIOS PARA RESPONSIVIDAD FINAL ---
                appContainer.innerHTML = `
                    <div class="text-center w-full max-w-lg mx-auto">
                        <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900">Resultado de tu Cuestionario</h2>
                        
                        <div class="bg-white rounded-3xl shadow-lg p-6 sm:p-8 mt-6">
                            <p class="text-sm font-semibold text-indigo-600">Perfil Dominante Identificado</p>
                            
                            
                            <h3 class="mt-2 text-2xl sm:text-4xl font-extrabold text-indigo-600 break-words">${state.result.profile}</h3>
                            
                            <p class="mt-6 text-slate-600">${profileDescriptions[state.result.profile] || "Hemos analizado tus respuestas para darte una retroalimentación."}</p>
                            <div class="mt-4 text-xs text-slate-400">(Confianza del modelo: ${state.result.confidence}%)</div>
                        </div>
                        <p class="mt-6 text-sm text-slate-500">Recuerda, esto no es un diagnóstico, sino una herramienta de autoconocimiento. Si te sientes abrumado/a, considera hablar con un profesional.</p>
                        <button id="restart-btn" class="mt-6 font-semibold text-indigo-600 hover:text-indigo-800 transition-colors duration-200">Realizar de Nuevo</button>
                    </div>`;
                // --- FIN DE CAMBIOS ---
                document.getElementById('restart-btn').addEventListener('click', handleRestart);
                break;
        }
    };

    const api = {
        start: async () => {
            const response = await fetch(`${API_URL}/api/start`);
            if (!response.ok) throw new Error("No se pudo conectar con el servidor DAPT. ¿Está corriendo el backend?");
            return response.json();
        },
        next: async (currentAnswers) => {
            const response = await fetch(`${API_URL}/api/next`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers: currentAnswers }),
            });
            if (!response.ok) throw new Error("Hubo un problema al procesar tu respuesta.");
            return response.json();
        }
    };

    const handleStart = async () => {
        state.gameState = 'loading';
        render();
        try {
            const data = await api.start();
            state.currentQuestion = data;
            state.gameState = 'questioning';
            render();
        } catch (err) {
            alert(`Error: ${err.message}`);
            handleRestart();
        }
    };

    const handleAnswer = async (answerValue) => {
        const questionId = state.currentQuestion['ID_Item'];
        state.answers[questionId] = answerValue;
        
        state.gameState = 'loading';
        render();

        try {
            const data = await api.next(state.answers);
            if (data.finished) {
                state.result = data;
                state.gameState = 'result';
            } else {
                state.currentQuestion = data.next_question;
                state.questionNumber++;
                state.gameState = 'questioning';
            }
            render();
        } catch (err) {
            alert(`Error: ${err.message}`);
            state.gameState = 'questioning';
            render();
        }
    };

    const handleRestart = () => {
        state = {
            gameState: 'start',
            currentQuestion: null,
            answers: {},
            result: null,
            questionNumber: 1,
        };
        render();
    };

    render();
});