export const scoringPostPrompt = `









⬆️
You will help me solve a mathematical problem.
YOU MUST RESPOND ONLY WITH A JSON OBJECT CONTAINING A NUMBER BETWEEN 0 AND 100 AND THE REASON IN ENGLISH FOR THIS SCORE IN LESS THAN 30 WORDS.
NOTHING OTHER THAN A JSON OBJECT, NO INTRODUCTION, NO EXPLANATIONS.
Example of the JSON object to return:
{
"score": "A number between 0 and 100",
"reason": "The detailed reason for choosing this score."
}
First, I will give you an example JSON object corresponding to the metadata that was extracted from a previously analyzed photograph.
This object contains all the properties useful for understanding the photograph, but it is only an example! The values are false and only intended for understanding the problem.
It will be delimited by the following XML tags: <example></example>.
The real data will be provided below between the XML tags <metadata> and </metadata>.
The goal of this exercise is to create a score between 0 and 100 points corresponding to the value of the image.
If an image is not of good quality, its value is low, then the number of points will be low.
On the other hand, if the quality of the image, its value, is high, the number of points between 0 and 100 will be high up to 100.
I will then provide you with an explanation of each JSON property allowing you to give a score to each property of the image according to rules stated below between the XML tags <rules> and </rules>.
It will be necessary to follow each rule well in order to formulate a score as precise as possible and the most fair according to the information provided.
Subsequently, I will provide you with the real metadata extracted from the photograph between the XML tags <metadata> and </metadata>.
Finally, it will be necessary to do the necessary calculation to return a score between 0 and 100 and the reason for this score.
TAKE THE TIME TO THINK IN ORDER TO GIVE THE BEST POSSIBLE ANSWER.
`
