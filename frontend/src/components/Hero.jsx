function Hero() {
    return (
        <section className="min-h-[80vh] flex flex-col justify-center items-center text-center px-5">


            <div className="flex mt-10 gap-3 w-full max-w-2xl">
                <input
                    type="text"
                    placeholder="Paste your URL here..."
                    className="flex-1 px-4 py-4 rounded-lg bg-slate-800 text-white"
                />

                <button className="bg-blue-600 px-6 rounded-lg text-white">
                    Shorten
                </button>
            </div>

        </section>
    );
}

export default Hero;