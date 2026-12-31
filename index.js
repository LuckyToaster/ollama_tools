import ollama from 'ollama'
import nodemailer from 'nodemailer'

// FUNCTIONS
async function sendMail(args) {
    const transporter = nodemailer.createTransport({ // Some documentation to look at: https://nodemailer.com/message/
        service: "gmail",
        auth: { 
            user: process.env.GOOGLE_SENDER_EMAIL, 
            pass: process.env.GOOGLE_APP_PASSWORD 
        }
    })
    const mailObj = { from: `"llm" ${process.env.GOOGLE_SENDER_EMAIL}`, subject: '', to: args.recipient, text: args.emailContent }
    return await transporter.sendMail(mailObj) 
}


async function getMovieData(args) {
    const BASE_URL = `http://www.omdbapi.com/?apikey=${process.env.OMDB_API_KEY}`;
    return await fetch(BASE_URL + '&type=movie&s=' + args.movieName).then(r => r.json())
}


async function getWeatherConditions(args) {
    const validCities = ['London', 'Paris', 'New York', 'Tokyo', 'Sydney']
    if (!validCities.includes(args.city)) return 'Unknown city'
    const conditions = ['sunny', 'cloudy', 'rainy', 'snowy']
    return conditions[Math.floor(Math.random() * conditions.length)]
}


// TOOLS
const sendMailTool = {
    type: 'function',
    function: {
        name: 'sendMail',
        description: 'Send an email to an email address',
        parameters: {
            type: 'object',
            required: ['recipient', 'emailContent'],
            properties: {
                recipient: { type: 'string', description: 'The destination/recipient email address' },
                emailContent: { type: 'string', description: 'The actual email body/content/message of the email' }
            }
        }
    }
}

const getMovieDataTool = {
    type: 'function',
    function: {
        name: 'getMovieData',
        description: "obtain data about a movie through the movie\'s title or name",
        parameters: {
            type: 'object',
            required: [ 'movieName' ],
            properties: {
                movieName: { type: 'string', description: 'The movie title or name' },
            }
        }
    }
}

const getWeatherConditionsTool = {
    type: 'function',
    function: {
        name: 'getWeatherConditions',
        description: 'Get the weather conditions for a city',
        parameters: {
            type: 'object',
            required: ['city'],
            properties: {
                city: { type: 'string', description: 'The name of the city' }
            }
        }
    }
};


const availableFuncs = {
    sendMail: sendMail,
    getMovieData: getMovieData,
    getWeatherConditions: getWeatherConditions
}


;(async () => {
    let messages = [{ role: 'user', content: 'Whats the weather like in Paris, and please send an email to senen.marques@live.u-tad.com saying "hi"'}]
    console.log('Prompt:', messages[0].content)

    const response = await ollama.chat({
        model: 'llama3.2:latest',
        messages: messages,
        tools: [sendMailTool, getMovieDataTool, getWeatherConditionsTool]
    })

    if (!response.message.tool_calls) {
        console.log('No tool calls returned from model')
        return
    }

    for (const tool of response.message.tool_calls) {
        console.log(tool)

        const func = availableFuncs[tool.function.name] 
        const output = await func(tool.function.arguments)

        messages.push(response.message)
        messages.push({ role: 'tool', content: output.toString() })
    }

    const finalResponse = await ollama.chat({ model: 'llama3.2:latest', messages: messages })
    console.log('Final response:', finalResponse.message.content);
})()


